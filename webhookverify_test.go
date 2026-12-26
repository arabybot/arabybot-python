package webhookverify

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/caddyserver/caddy/v2"
	"github.com/caddyserver/caddy/v2/caddyconfig/caddyfile"
	"github.com/caddyserver/caddy/v2/caddytest"
	"github.com/caddyserver/caddy/v2/modules/caddyhttp"
)

const secret = "0123456789abcdef0123456789abcdef"

func sign(key, text string) string {
	mac := hmac.New(sha256.New, []byte(key))
	_, _ = mac.Write([]byte(text))
	return "sha256=" + hex.EncodeToString(mac.Sum(nil))
}

// app remembers what reached it.
type app struct {
	calls    int
	body     string
	verified string
	length   int64
}

func (a *app) ServeHTTP(w http.ResponseWriter, r *http.Request) error {
	a.calls++
	body, _ := io.ReadAll(r.Body)
	a.body, a.verified, a.length = string(body), r.Header.Get(verifiedHeader), r.ContentLength
	w.WriteHeader(http.StatusNoContent)
	return nil
}

// build makes the handler out of the block of a Caddyfile.
func build(t *testing.T, text string) *WebhookVerify {
	t.Helper()
	v := new(WebhookVerify)
	if err := v.UnmarshalCaddyfile(caddyfile.NewTestDispenser(text)); err != nil {
		t.Fatal(err)
	}
	ctx, cancel := caddy.NewContext(caddy.Context{Context: context.Background()})
	t.Cleanup(cancel)
	if err := v.Provision(ctx); err != nil {
		t.Fatal(err)
	}
	if err := v.Validate(); err != nil {
		t.Fatal(err)
	}
	return v
}

// send gives the status, and the answer when there is one.
func send(v *WebhookVerify, next *app, r *http.Request) (int, *httptest.ResponseRecorder) {
	w := httptest.NewRecorder()
	if err := v.ServeHTTP(w, r, next); err != nil {
		return err.(caddyhttp.HandlerError).StatusCode, w
	}
	return w.Code, w
}

func post(body string, headers ...string) *http.Request {
	r := httptest.NewRequest(http.MethodPost, "/webhook", strings.NewReader(body))
	for i := 0; i < len(headers); i += 2 {
		r.Header.Set(headers[i], headers[i+1])
	}
	return r
}

func TestSignature(t *testing.T) {
	body := `{"object":"whatsapp_business_account","entry":[{"id":"1","text":"مرحبا"}]}`
	right := sign(secret, body)
	cases := []struct {
		name, signature string
		status          int
	}{
		{"right", right, 204},
		{"right, capital letters", "sha256=" + strings.ToUpper(strings.TrimPrefix(right, "sha256=")), 204},
		{"other key", sign("another key", body), 401},
		{"other body", sign(secret, body+" "), 401},
		{"no prefix", strings.TrimPrefix(right, "sha256="), 401},
		{"cut short", right[:40], 401},
		{"only the prefix", "sha256=", 401},
		{"not hex", "sha256=zz", 401},
		{"missing", "", 401},
	}
	for _, provider := range []string{"meta", "github"} {
		for _, c := range cases {
			t.Run(provider+", "+c.name, func(t *testing.T) {
				next, v := &app{}, build(t, "webhook_verify "+provider+" {\n secret "+secret+"\n}")
				r := post(body, verifiedHeader, "a lie")
				if c.signature != "" {
					r.Header.Set("X-Hub-Signature-256", c.signature)
				}
				if status, _ := send(v, next, r); status != c.status {
					t.Fatalf("status %d, want %d", status, c.status)
				}
				if c.status != 204 {
					if next.calls != 0 {
						t.Fatal("a refused request reached the application")
					}
					return
				}
				if next.body != body || next.length != int64(len(body)) || next.verified != provider {
					t.Fatalf("the application got %q (%d bytes, %q)", next.body, next.length, next.verified)
				}
			})
		}
	}
}

func TestSecondKeyWhileChanging(t *testing.T) {
	next, v := &app{}, build(t, "webhook_verify {\n secret new-key\n secret "+secret+"\n}")
	send(v, next, post("{}", "X-Hub-Signature-256", sign(secret, "{}")))
	send(v, next, post("{}", "X-Hub-Signature-256", sign("new-key", "{}")))
	if next.calls != 2 {
		t.Fatalf("%d of 2 requests passed", next.calls)
	}
}

func TestConfirmation(t *testing.T) {
	good := "/webhook?hub.mode=subscribe&hub.verify_token=my+token&hub.challenge=1158201444"
	get := func(target string) *http.Request { return httptest.NewRequest(http.MethodGet, target, nil) }

	next, v := &app{}, build(t, "webhook_verify {\n secret "+secret+"\n verify_token \"my token\"\n}")
	status, w := send(v, next, get(good))
	if status != 200 || w.Body.String() != "1158201444" || !strings.HasPrefix(w.Header().Get("Content-Type"), "text/plain") {
		t.Fatalf("got %d %q %v", status, w.Body.String(), w.Header())
	}
	for _, target := range []string{
		"/webhook",
		"/webhook?hub.mode=subscribe&hub.challenge=1",
		"/webhook?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=1",
		"/webhook?hub.mode=unsubscribe&hub.verify_token=my+token&hub.challenge=1",
	} {
		if status, _ := send(v, next, get(target)); status != 403 {
			t.Fatalf("%s: %d", target, status)
		}
	}
	if next.calls != 0 {
		t.Fatal("the module answers itself, the application must not see it")
	}

	next, v = &app{}, build(t, "webhook_verify {\n secret "+secret+"\n}")
	r := get(good)
	r.Header.Set(verifiedHeader, "meta")
	send(v, next, r)
	if next.calls != 1 || next.verified != "" {
		t.Fatal("without a verify token the application answers, and the request carries no mark")
	}
}

func TestSignedTime(t *testing.T) {
	now := time.Unix(1798000000, 0)
	body := `{"event":"order.created","store_id":12}`
	stamp := func(shift int64) string { return strconv.FormatInt(now.Unix()+shift, 10) }
	cases := []struct {
		name, time, signature string
		status                int
	}{
		{"fresh", stamp(-10), sign(secret, stamp(-10)+"."+body), 204},
		{"clock a little ahead", stamp(60), sign(secret, stamp(60)+"."+body), 204},
		{"old", stamp(-301), sign(secret, stamp(-301)+"."+body), 401},
		{"far ahead", stamp(301), sign(secret, stamp(301)+"."+body), 401},
		{"absurd", "9223372036854775807", sign(secret, "9223372036854775807."+body), 401},
		{"new time on an old signature", stamp(0), sign(secret, stamp(-900)+"."+body), 401},
		{"time not signed", stamp(0), sign(secret, body), 401},
		{"no time", "", sign(secret, "."+body), 401},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			next, v := &app{}, build(t, "webhook_verify arabybot {\n secret "+secret+"\n}")
			v.now = func() time.Time { return now }
			status, _ := send(v, next, post(body, "X-ArabyBot-Timestamp", c.time, "X-ArabyBot-Signature", c.signature))
			if status != c.status || (c.status == 204) != (next.calls == 1) {
				t.Fatalf("status %d, want %d, %d calls", status, c.status, next.calls)
			}
			if next.calls == 1 && (next.body != body || next.verified != "arabybot") {
				t.Fatalf("the application got %q %q", next.body, next.verified)
			}
		})
	}
}

func TestOtherMethods(t *testing.T) {
	for provider := range senders {
		next, v := &app{}, build(t, "webhook_verify "+provider+" {\n secret "+secret+"\n}")
		methods := []string{http.MethodHead, http.MethodPut, http.MethodDelete, http.MethodOptions}
		if provider != "meta" {
			methods = append(methods, http.MethodGet)
		}
		for _, method := range methods {
			status, w := send(v, next, httptest.NewRequest(method, "/", nil))
			if status != 405 || w.Header().Get("Allow") != "POST" {
				t.Fatalf("%s %s: %d", provider, method, status)
			}
		}
		if next.calls != 0 {
			t.Fatal("reached the application")
		}
	}
}

func TestLargeBody(t *testing.T) {
	next, v := &app{}, build(t, "webhook_verify {\n secret "+secret+"\n max_size 10B\n}")
	exact, over := "0123456789", "0123456789a"
	if status, _ := send(v, next, post(exact, "X-Hub-Signature-256", sign(secret, exact))); status != 204 {
		t.Fatalf("a body at the limit: %d", status)
	}
	if status, _ := send(v, next, post(over, "X-Hub-Signature-256", sign(secret, over))); status != 413 {
		t.Fatalf("a body over the limit: %d", status)
	}
	// Sent in parts, so the length is not known before reading.
	r := post(over, "X-Hub-Signature-256", sign(secret, over))
	r.ContentLength = -1
	if status, _ := send(v, next, r); status != 413 || next.calls != 1 {
		t.Fatalf("a body of unknown length over the limit: %d", status)
	}
}

func TestReportOnly(t *testing.T) {
	next, v := &app{}, build(t, "webhook_verify {\n secret "+secret+"\n max_size 10B\n report_only\n}")
	send(v, next, post("{}", verifiedHeader, "meta"))
	if next.calls != 1 || next.body != "{}" || next.verified != "" {
		t.Fatalf("got %+v", next)
	}
	r := post("a body longer than ten")
	r.ContentLength = -1
	send(v, next, r)
	if next.body != "a body longer than ten" {
		t.Fatalf("the application got %q", next.body)
	}
}

func TestKeysFromElsewhere(t *testing.T) {
	file := filepath.Join(t.TempDir(), "key")
	if err := os.WriteFile(file, []byte(secret+"\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	t.Setenv("WEBHOOK_KEY", "from-the-environment")
	next, v := &app{}, build(t, "webhook_verify {\n secret {file."+file+"} {env.WEBHOOK_KEY}\n}")
	send(v, next, post("{}", "X-Hub-Signature-256", sign(secret, "{}")))
	send(v, next, post("{}", "X-Hub-Signature-256", sign("from-the-environment", "{}")))
	if next.calls != 2 {
		t.Fatalf("%d of 2 keys were used", next.calls)
	}
}

// A mistake has to keep Caddy from taking the configuration.
func TestMistakes(t *testing.T) {
	for text, message := range map[string]string{
		"webhook_verify":                                               "no secret to check signatures with",
		"webhook_verify stripe {\n secret x\n}":                        "provider must be meta, github or arabybot",
		"webhook_verify {\n secret {env.NOT_SET_ANYWHERE}\n}":          "secret 1",
		"webhook_verify {\n secret {file./does/not/exist}\n}":          "secret 1",
		"webhook_verify {\n secret {nothing.known}\n}":                 "secret 1",
		"webhook_verify {\n secret\n}":                                 "wrong argument count",
		"webhook_verify github {\n secret x\n verify_token y\n}":       "verify_token is only for meta",
		"webhook_verify {\n secret x\n verify_token {env.NOT_SET}\n}":  "verify_token",
		"webhook_verify {\n secret x\n max_size many\n}":               "max_size must be a size",
		"webhook_verify {\n secret x\n max_size 0\n}":                  "max_size must be a size",
		"webhook_verify {\n secret x\n max_age soon\n}":                "max_age must be a time",
		"webhook_verify {\n secret x\n reportonly\n}":                  "does not know",
		"webhook_verify meta github {\n secret x\n}":                   "wrong argument count",
	} {
		t.Run(text, func(t *testing.T) {
			caddytest.AssertLoadError(t, site(text), "caddyfile", message)
		})
	}
}

func site(directives string) string {
	return `{
	skip_install_trust
	admin localhost:2999
	http_port 9080
	https_port 9443
	grace_period 1ns
}
http://localhost:9080 {
	` + directives + `
}`
}

// The whole way: a Caddyfile, a running Caddy, and an application behind it.
func TestInCaddy(t *testing.T) {
	behind := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		_, _ = w.Write([]byte(r.URL.Path + "|" + r.Header.Get(verifiedHeader) + "|" + string(body)))
	}))
	defer behind.Close()

	tester := caddytest.NewTester(t)
	tester.InitServer(site(`
	webhook_verify /webhook/whatsapp* {
		secret `+secret+`
		verify_token a-token
	}
	webhook_verify /webhook/github* github {
		secret `+secret+`
	}
	handle_errors {
		respond "{err.status_code} {err.message}"
	}
	reverse_proxy `+strings.TrimPrefix(behind.URL, "http://")), "caddyfile")

	const base = "http://localhost:9080"
	ask := func(method, path, body, signature string, status int, answer string) {
		t.Helper()
		r, err := http.NewRequest(method, base+path, strings.NewReader(body))
		if err != nil {
			t.Fatal(err)
		}
		if signature != "" {
			r.Header.Set("X-Hub-Signature-256", signature)
		}
		r.Header.Set(verifiedHeader, "a lie")
		tester.AssertResponse(r, status, answer)
	}
	body := `{"text":"مرحبا"}`
	ask("POST", "/webhook/whatsapp", body, sign(secret, body), 200, "/webhook/whatsapp|meta|"+body)
	ask("POST", "/webhook/github", body, sign(secret, body), 200, "/webhook/github|github|"+body)
	ask("POST", "/webhook/whatsapp", body, sign("x", body), 401, "401 the signature is wrong")
	ask("POST", "/webhook/whatsapp/", body, "", 401, "401 the signature is missing")
	ask("POST", "//webhook//WhatsApp", body, "", 401, "401 the signature is missing")
	ask("PUT", "/webhook/whatsapp", body, "", 405, "405 only POST is accepted")
	ask("GET", "/webhook/whatsapp?hub.mode=subscribe&hub.verify_token=a-token&hub.challenge=77", "", "", 200, "77")
	ask("GET", "/webhook/whatsapp?hub.mode=subscribe&hub.verify_token=other&hub.challenge=77", "", "", 403, "403 the verify token is different")
}

func TestAdapt(t *testing.T) {
	caddytest.AssertAdapt(t, `example.com {
	webhook_verify /webhook/whatsapp* meta {
		secret       {env.META_APP_SECRET} {env.META_APP_SECRET_BEFORE}
		verify_token {env.META_VERIFY_TOKEN}
		max_size     1MiB
		max_age      2m
		report_only
	}
	reverse_proxy app:3000
}`, "caddyfile", `{
	"apps": {
		"http": {
			"servers": {
				"srv0": {
					"listen": [
						":443"
					],
					"routes": [
						{
							"match": [
								{
									"host": [
										"example.com"
									]
								}
							],
							"handle": [
								{
									"handler": "subroute",
									"routes": [
										{
											"match": [
												{
													"path": [
														"/webhook/whatsapp*"
													]
												}
											],
											"handle": [
												{
													"handler": "webhook_verify",
													"max_age": 120000000000,
													"max_size": 1048576,
													"provider": "meta",
													"report_only": true,
													"secrets": [
														"{env.META_APP_SECRET}",
														"{env.META_APP_SECRET_BEFORE}"
													],
													"verify_token": "{env.META_VERIFY_TOKEN}"
												}
											]
										},
										{
											"handle": [
												{
													"handler": "reverse_proxy",
													"upstreams": [
														{
															"dial": "app:3000"
														}
													]
												}
											]
										}
									]
								}
							],
							"terminal": true
						}
					]
				}
			}
		}
	}
}`)
}
