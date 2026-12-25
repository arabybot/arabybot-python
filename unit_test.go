package main

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/http"
	"strings"
	"sync"
	"testing"
	"time"

	arabybot "github.com/arabybot/arabybot-go"
)

// api stands in for ArabyBot: it keeps every request, and answers by the phone or the template of the message.
type api struct {
	mu       sync.Mutex
	requests []map[string]any
	tries    map[string]int
	keyOK    bool
	busyFor  int // how many tries of "busy" get a 503
}

func newAPI() *api { return &api{tries: map[string]int{}, keyOK: true, busyFor: 2} }

func (a *api) client() *arabybot.Client {
	return arabybot.New("abk_test", arabybot.WithRetries(0), arabybot.WithHTTPClient(&http.Client{Transport: a}))
}

func (a *api) RoundTrip(r *http.Request) (*http.Response, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if r.Header.Get("Authorization") != "Bearer abk_test" {
		return nil, errors.New("the key is not in the header")
	}
	if !a.keyOK {
		return answer(401, `{"success":false,"error_code":"INVALID_KEY","message_en":"The key was revoked"}`), nil
	}
	if r.URL.Path == "/api/v1/me" {
		return answer(200, `{"success":true,"key":"test","numbers":[]}`), nil
	}
	body := map[string]any{}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		return nil, err
	}
	name, _ := body["template"].(string)
	reference, _ := body["reference"].(string)
	a.tries[name]++
	a.requests = append(a.requests, body)
	switch name {
	case "busy":
		if a.tries[name] <= a.busyFor {
			return answer(503, `{"success":false,"error_code":"TRY_AGAIN","message_en":"WhatsApp is busy"}`), nil
		}
	case "cut":
		return nil, io.ErrUnexpectedEOF
	case "unknown":
		return answer(404, `{"success":false,"error_code":"TEMPLATE_NOT_FOUND","message_en":"No template with this name"}`), nil
	case "limit":
		return answer(402, `{"success":false,"error_code":"MONTHLY_LIMIT","message_en":"The plan's monthly limit is reached"}`), nil
	}
	if reference == "twice" && a.tries["#"+reference] > 0 {
		return answer(200, `{"success":true,"id":7,"status":"sent","duplicate":true}`), nil
	}
	a.tries["#"+reference]++

	return answer(202, `{"success":true,"id":7,"status":"accepted"}`), nil
}

func answer(status int, body string) *http.Response {
	return &http.Response{StatusCode: status, Header: http.Header{}, Body: io.NopCloser(strings.NewReader(body))}
}

func (a *api) count(template string) int {
	a.mu.Lock()
	defer a.mu.Unlock()

	return a.tries[template]
}

func TestParse(t *testing.T) {
	good := map[string]func(*message) bool{
		`{"to":"+201001234567","template":"a","variables":["Sara","1042"],"reference":"r"}`: func(m *message) bool {
			return m.To == "201001234567" && len(m.list) == 2 && m.named == nil && m.Reference == "r"
		},
		`{"to":"201001234567","template":"a","variables":{"name":"Sara"}}`: func(m *message) bool { return m.named["name"] == "Sara" && m.list == nil },
		`{"to":"201001234567","text":"hello"}`:                             func(m *message) bool { return m.Reference == "id-1" && m.From == "20100" },
		`{"to":"201001234567","text":"hello","from":"966"}`:                func(m *message) bool { return m.From == "966" },
		`{"to":"201001234567","text":"x","variables":null}`:                func(m *message) bool { return m.list == nil },
		`{"to":"2","text":"x","reference":"` + strings.Repeat("a", 101) + `"}`: func(m *message) bool {
			return len(m.Reference) == 64
		},
	}
	for body, right := range good {
		if m, err := parse([]byte(body), "id-1", "20100"); err != nil || !right(m) {
			t.Errorf("%s: %+v, %v", body, m, err)
		}
	}
	for body, says := range map[string]string{
		``:      "not a message",
		`hello`: "not a message",
		`[]`:    "not a message",
		`{"to":"1","text":"a"} {"to":"2","text":"b"}`: "more after it",
		`{"text":"a"}`:                                         `"to" is missing`,
		`{"to":"1"}`:                                           `"template" or "text"`,
		`{"to":"1","text":"a","template":"b"}`:                 "cannot stand together",
		`{"to":"1","template":"a","variables":[1]}`:            "quotation marks",
		`{"to":"1","template":"a","veriables":["typing"]}`:     "veriables",
		`{"to":"1","template":"a","variables":"one"}`:          "neither a list",
		`{"to":201001234567,"template":"a","variables":["b"]}`: "not a message",
	} {
		if _, err := parse([]byte(body), "", ""); err == nil || !strings.Contains(err.Error(), says) {
			t.Errorf("%s: %v", body, err)
		}
	}
}

func TestFates(t *testing.T) {
	short := []time.Duration{time.Millisecond, time.Millisecond, time.Millisecond}
	for name, want := range map[string]struct {
		body  string
		key   bool
		fate  fate
		tries int
		code  string
	}{
		"sent":                         {`{"to":"201001234567","template":"ok"}`, true, sent, 1, ""},
		"tried again until it works":   {`{"to":"201001234567","template":"busy"}`, true, sent, 3, ""},
		"refused for good":             {`{"to":"201001234567","template":"unknown"}`, true, failed, 1, "TEMPLATE_NOT_FOUND"},
		"over the monthly limit":       {`{"to":"201001234567","template":"limit"}`, true, failed, 1, "MONTHLY_LIMIT"},
		"cut off, with a reference":    {`{"to":"201001234567","template":"cut","reference":"r"}`, true, failed, 4, ""},
		"cut off, without one":         {`{"to":"201001234567","template":"cut"}`, true, failed, 1, ""},
		"the account's fault, not its": {`{"to":"201001234567","template":"ok"}`, false, account, 0, "INVALID_KEY"},
	} {
		stub := newAPI()
		stub.keyOK = want.key
		m, err := parse([]byte(want.body), "", "")
		if err != nil {
			t.Fatal(err)
		}
		_, got, err := (&sender{client: stub.client(), waits: short}).send(context.Background(), m)
		if got != want.fate || stub.count(m.Template) != want.tries || arabybot.Code(err) != want.code {
			t.Errorf("%s: fate %d after %d tries, %v", name, got, stub.count(m.Template), err)
		}
	}

	ctx, cancel := context.WithCancel(context.Background())
	stub := newAPI()
	stub.busyFor = 100
	m, _ := parse([]byte(`{"to":"201001234567","template":"busy"}`), "", "")
	time.AfterFunc(20*time.Millisecond, cancel)
	if _, got, _ := (&sender{client: stub.client(), waits: []time.Duration{time.Hour}}).send(ctx, m); got != stopped {
		t.Errorf("the program ended during a wait: fate %d", got)
	}
}

func TestNeverLeft(t *testing.T) {
	_, dial := net.DialTimeout("tcp", "127.0.0.1:1", time.Second)
	if !neverLeft(dial) || neverLeft(io.ErrUnexpectedEOF) {
		t.Error("only a connection that was never made is safe to repeat")
	}
}

func TestTheWaitsFitIntoRabbitMQsPatience(t *testing.T) {
	total := time.Duration(0)
	for _, wait := range waits {
		total += max(wait, longestWait) + 30*time.Second // the longest pause ArabyBot may ask for, and the longest request
	}
	if total > 35*time.Minute {
		t.Errorf("a message may be held for %s", total)
	}
}

func TestMasked(t *testing.T) {
	if masked("201001234567") != "2010…567" || masked("123") != "…" {
		t.Error(masked("201001234567"), masked("123"))
	}
}
