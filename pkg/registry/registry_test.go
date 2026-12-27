package registry

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func TestReadWHOIS(t *testing.T) {
	raw, err := os.ReadFile("testdata/whois.json")
	if err != nil {
		t.Fatal(err)
	}
	var cases []struct{ Ending, Said, Ends, Registrar string }
	if err := json.Unmarshal(raw, &cases); err != nil {
		t.Fatal(err)
	}
	for _, one := range cases {
		got, ends := ReadWHOIS(one.Said, one.Ending), "-"
		if !got.Ends.IsZero() {
			ends = got.Ends.Format(time.DateOnly)
		}
		if ends != one.Ends || got.Registrar != one.Registrar {
			t.Errorf(".%s: %s, %q; want %s, %q", one.Ending, ends, got.Registrar, one.Ends, one.Registrar)
		}
	}
}

func TestNotRegistered(t *testing.T) {
	for _, said := range []string{"No match for \"X.MA\".", "Domain not found.", "NOT FOUND", "domain: x.ru\nStatus: free", "The queried object does not exist: x", "x.it is available"} {
		if got := ReadWHOIS(said, "xx"); got.State != Free {
			t.Errorf("%q: %s", said, got.State)
		}
	}
	for _, said := range []string{"Status:\tNOT AVAILABLE\n", "domain: x\nregistrar: free names ltd\nexpires: 2040-01-01"} {
		if got := ReadWHOIS(said, "xx"); got.State == Free {
			t.Errorf("%q: free", said)
		}
	}
}

func TestDay(t *testing.T) {
	for text, want := range map[string]string{"2027-03-01T00:00:00Z": "2027-03-01", "20270301": "2027-03-01", "1-Mar-2027": "2027-03-01", "01 March 2027": "2027-03-01", "Mon Mar 1 12:00:00 GMT 2027": "2027-03-01", "13/03/2027": "2027-03-13", "03/04/2027": "", "2027-13-01": "", "": "", "soon": "", "0000-00-00": ""} {
		got := ""
		if at := Day(text, false); !at.IsZero() {
			got = at.Format(time.DateOnly)
		}
		if got != want {
			t.Errorf("%q: %q, want %q", text, got, want)
		}
	}
}

type world struct {
	*Client
	asked atomic.Int32
	busy  atomic.Int32
	most  atomic.Int32
}

func answerOf(name, ends string, states ...string) string {
	events := ""
	if ends != "" {
		events = fmt.Sprintf(`{"eventAction":"registration","eventDate":"2001-01-01T00:00:00Z"},{"eventAction":"expiration","eventDate":%q}`, ends)
	}
	words, _ := json.Marshal(states)
	return fmt.Sprintf(`{"objectClassName":"domain","ldhName":%q,"status":%s,"events":[%s],"entities":[{"roles":["registrar"],"vcardArray":["vcard",[["version",{},"text","4.0"],["fn",{},"text","Good Names Ltd"]]]}]}`, name, words, events)
}

func newWorld(t *testing.T) *world {
	w := &world{}
	var limited atomic.Bool
	mux := http.NewServeMux()
	server := httptest.NewServer(mux)
	t.Cleanup(server.Close)
	mux.HandleFunc("/dns.json", func(out http.ResponseWriter, _ *http.Request) {
		_, _ = fmt.Fprintf(out, `{"services":[[["com","uk","org"],[%q]]]}`, server.URL+"/rdap")
	})
	mux.HandleFunc("/rdap/domain/", func(out http.ResponseWriter, in *http.Request) {
		w.asked.Add(1)
		now := w.busy.Add(1)
		defer w.busy.Add(-1)
		for old := w.most.Load(); now > old && !w.most.CompareAndSwap(old, now); old = w.most.Load() {
		}
		time.Sleep(5 * time.Millisecond)
		switch name := strings.TrimPrefix(in.URL.Path, "/rdap/domain/"); name {
		case "good.com":
			_, _ = fmt.Fprint(out, answerOf(name, "2090-05-06T07:08:09Z", "active"))
		case "late.com":
			_, _ = fmt.Fprint(out, answerOf(name, "2020-05-06T07:08:09Z", "active"))
		case "held.com":
			_, _ = fmt.Fprint(out, answerOf(name, "2090-05-06T07:08:09Z", "client hold"))
		case "lost.com":
			_, _ = fmt.Fprint(out, answerOf(name, "2090-05-06T07:08:09Z", "redemption period", "client hold"))
		case "going.com":
			_, _ = fmt.Fprint(out, answerOf(name, "2090-05-06T07:08:09Z", "Pending Delete", "redemption period"))
		case "quiet.com":
			_, _ = fmt.Fprint(out, answerOf(name, ""))
		case "co.uk":
			_, _ = fmt.Fprint(out, answerOf(name, ""))
		case "shop.co.uk":
			_, _ = fmt.Fprint(out, answerOf(name, "2091-01-02T00:00:00Z"))
		case "busy.com":
			if limited.CompareAndSwap(false, true) {
				out.Header().Set("Retry-After", "1")
				out.WriteHeader(http.StatusTooManyRequests)
				return
			}
			_, _ = fmt.Fprint(out, answerOf(name, "2092-01-02T00:00:00Z"))
		case "broken.com":
			out.WriteHeader(http.StatusBadGateway)
		case "page.com":
			_, _ = fmt.Fprint(out, "<html>Welcome</html>")
		default:
			out.WriteHeader(http.StatusNotFound)
		}
	})
	w.Client = New(server.Client())
	w.List = server.URL + "/dns.json"
	w.InUse = func(_ context.Context, name string) bool { return name == "hidden.com" }
	w.Talk = func(_ context.Context, server, question string) (string, error) {
		switch server + " " + question {
		case "whois.iana.org tr":
			return "domain: TR\nwhois:        whois.example.tr\nstatus: ACTIVE\n", nil
		case "whois.iana.org eg":
			return "domain: EG\nstatus: ACTIVE\n", nil
		case "whois.example.tr shop.com.tr":
			return "Registrar: A\r\nExpires on..............: 2090-Aug-22.\r\n", nil
		case "whois.example.tr nobody.tr":
			return "No match found for \"nobody.tr\"", nil
		}
		return "", errors.New("closed")
	}
	return w
}

func TestLook(t *testing.T) {
	w := newWorld(t)
	for _, one := range []struct {
		asked, name string
		state       State
		ends        string
		registrar   string
	}{
		{"good.com", "good.com", OK, "2090-05-06", "Good Names Ltd"},
		{"WWW.Good.com.", "good.com", OK, "2090-05-06", "Good Names Ltd"},
		{"a.b.good.com", "good.com", OK, "2090-05-06", "Good Names Ltd"},
		{"late.com", "late.com", Expired, "2020-05-06", "Good Names Ltd"},
		{"held.com", "held.com", Hold, "2090-05-06", "Good Names Ltd"},
		{"lost.com", "lost.com", Redemption, "2090-05-06", "Good Names Ltd"},
		{"going.com", "going.com", Deleted, "2090-05-06", "Good Names Ltd"},
		{"quiet.com", "quiet.com", NoDate, "", "Good Names Ltd"},
		{"www.shop.co.uk", "shop.co.uk", OK, "2091-01-02", "Good Names Ltd"},
		{"busy.com", "busy.com", OK, "2092-01-02", "Good Names Ltd"},
		{"broken.com", "broken.com", Silent, "", ""},
		{"page.com", "page.com", Free, "", ""},
		{"nobody.com", "nobody.com", Free, "", ""},
		{"hidden.com", "hidden.com", NoDate, "", ""},
		{"www.shop.com.tr", "shop.com.tr", OK, "2090-08-22", "A"},
		{"nobody.tr", "nobody.tr", Free, "", ""},
		{"other.tr", "other.tr", Silent, "", ""},
		{"google.com.eg", "google.com.eg", NoDate, "", ""},
		{"google.es", "google.es", NoDate, "", ""},
		{"file.notanending", "file.notanending", Free, "", ""},
		{"localhost", "localhost", Silent, "", ""},
	} {
		got, ends := w.Look(context.Background(), one.asked), ""
		if !got.Ends.IsZero() {
			ends = got.Ends.Format(time.DateOnly)
		}
		if got.Name != one.name || got.State != one.state || ends != one.ends || got.Registrar != one.registrar {
			t.Errorf("%s: %+v; want %+v", one.asked, got, one)
		}
	}
}

func TestFewAtOnce(t *testing.T) {
	w := newWorld(t)
	done := make(chan Answer)
	for i := range 20 {
		go func() { done <- w.Look(context.Background(), fmt.Sprintf("name%d.com", i)) }()
	}
	for range 20 {
		<-done
	}
	if most := w.most.Load(); most > atOnce {
		t.Errorf("%d questions at once, at most %d allowed", most, atOnce)
	}
	if asked := w.asked.Load(); asked != 20 {
		t.Errorf("asked %d times", asked)
	}
}

func TestNoList(t *testing.T) {
	w := newWorld(t)
	w.List += ".gone"
	if got := w.Look(context.Background(), "good.com"); got.State != Silent {
		t.Errorf("%+v", got)
	}
	if _, err := w.Endings(context.Background()); err == nil {
		t.Error("no error")
	}
}

func TestStops(t *testing.T) {
	w := newWorld(t)
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if got := w.Look(ctx, "good.com"); got.State != Silent {
		t.Errorf("%+v", got)
	}
}
