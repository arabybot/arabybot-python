package wordpressguard

import (
	"context"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/caddyserver/caddy/v2"
	"github.com/caddyserver/caddy/v2/caddyconfig/caddyfile"
	"github.com/caddyserver/caddy/v2/caddytest"
	"github.com/caddyserver/caddy/v2/modules/caddyhttp"
)

// site answers like WordPress: the password "right" signs the visitor in.
type site struct {
	mu    sync.Mutex
	calls int
}

func (s *site) ServeHTTP(w http.ResponseWriter, r *http.Request) error {
	s.mu.Lock()
	s.calls++
	s.mu.Unlock()
	if r.Method == http.MethodPost && r.FormValue("pwd") == "right" {
		w.Header().Add("Set-Cookie", "wordpress_test_cookie=1; path=/")
		w.Header().Add("Set-Cookie", "wordpress_logged_in_abc=sara%7C1798000000%7Cx; path=/; HttpOnly")
		w.WriteHeader(http.StatusFound)
		return nil
	}
	if r.FormValue("action") == "logout" {
		w.Header().Add("Set-Cookie", "wordpress_logged_in_abc=+; path=/")
	}
	_, err := w.Write([]byte("page"))
	return err
}

// guarded is a guard with a site behind it.
type guarded struct {
	*WordPressGuard
	site *site
}

// build makes the handler out of the lines of a Caddyfile's block.
func build(t testing.TB, lines ...string) guarded {
	t.Helper()
	g := new(WordPressGuard)
	text := "wordpress_guard {\n" + strings.Join(lines, "\n") + "\n}"
	if err := g.UnmarshalCaddyfile(caddyfile.NewTestDispenser(text)); err != nil {
		t.Fatal(err)
	}
	ctx, cancel := caddy.NewContext(caddy.Context{Context: context.Background()})
	t.Cleanup(cancel)
	if err := g.Provision(ctx); err != nil {
		t.Fatal(err)
	}
	if err := g.Validate(); err != nil {
		t.Fatal(err)
	}
	return guarded{g, &site{}}
}

func (g guarded) ask(method, target, from string, headers map[string]string) (int, *httptest.ResponseRecorder) {
	r := httptest.NewRequest(method, target, nil)
	if from != "" {
		r.RemoteAddr = from
	}
	for name, value := range headers {
		r.Header.Set(name, value)
	}
	w := httptest.NewRecorder()
	if err := g.ServeHTTP(w, r, g.site); err != nil {
		return err.(caddyhttp.HandlerError).StatusCode, w
	}
	return w.Code, w
}

func TestRequests(t *testing.T) {
	signed := map[string]string{"Cookie": "a=b; wordpress_logged_in_0123=sara%7C1"}
	app := map[string]string{"Authorization": "Basic c2FyYTp4"}
	cases := []struct {
		target  string
		headers map[string]string
		status  int
	}{
		// The old remote interface.
		{"/xmlrpc.php", nil, 403},
		{"//xmlrpc.php", nil, 403},
		{"/blog/xmlrpc.php?rsd", nil, 403},
		{"/XMLRPC.PHP", nil, 403},
		{"/xmlrpc.php/x", nil, 403},
		{"/a/../xmlrpc.php", nil, 403},
		{"/%78mlrpc.php", nil, 403},
		{"/how-to-close-xmlrpc-php/", nil, 200},

		// PHP where only media belongs.
		{"/wp-content/uploads/2026/12/shell.php", nil, 403},
		{"/wp-content/uploads/a.PhP/b.jpg", nil, 403},
		{"/shop/wp-content/uploads/x.phtml", nil, 403},
		{"/wp-content/uploads/2026/12/", nil, 403},
		{"/wp-content/uploads/cache", nil, 403},
		{"/wp-content/uploads/", nil, 403},
		{"/wp-content/uploads/2026/12/photo.jpg", nil, 200},
		{"/wp-content/uploads/2026/12/php-guide.pdf", nil, 200},
		{"/wp-content/plugins/woocommerce/file.php", nil, 200},
		{"/wp-content/", nil, 200},
		{"/wp-admin/admin-ajax.php", nil, 200},

		// Private files.
		{"/.env", nil, 403},
		{"/app/.env.production", nil, 403},
		{"/.git/config", nil, 403},
		{"/.htaccess", nil, 403},
		{"/.user.ini", nil, 403},
		{"/.wp-config.php.swp", nil, 403},
		{"/wp-config.php", nil, 403},
		{"/wp-config.php.bak", nil, 403},
		{"/wp-config.php~", nil, 403},
		{"/wp-config.old", nil, 403},
		{"/wp-content/debug.log", nil, 403},
		{"/backup.sql", nil, 403},
		{"/site.sql.gz", nil, 403},
		{"/.well-known/acme-challenge/token", nil, 200},
		{"/.well-known/.env", nil, 403},
		{"/wp-config-explained/", nil, 200},
		{"/wp-config-explained.html", nil, 200},
		{"/learn-sql/", nil, 200},

		// Lists of usernames.
		{"/?author=1", nil, 403},
		{"/?author[]=1", nil, 403},
		{"/?author%5B0%5D=2", nil, 403},
		{"/wp-json/wp/v2/users", nil, 403},
		{"/wp-json/wp/v2/users/1", nil, 403},
		{"/index.php/wp-json/wp/v2/users/", nil, 403},
		{"/?rest_route=/wp/v2/users", nil, 403},
		{"/?rest_route=/wp/v2//users/1", nil, 403},
		{"/wp-json/wp/v2/users", signed, 200},
		{"/wp-json/wp/v2/users", app, 200},
		{"/?author=1", signed, 200},
		{"/wp-admin/edit.php?author=1", nil, 200},
		{"/?author=sara", nil, 200},
		{"/wp-json/wp/v2/posts", nil, 200},
		{"/wp-json/wc/v3/products", nil, 200},

		// Ordinary pages.
		{"/", nil, 200},
		{"/wp-login.php", nil, 200},
		{"/%D8%A7%D9%84%D8%B9%D8%B1%D9%88%D8%B6/", nil, 200},
	}
	guard, watching, off := build(t), build(t, "report_only"), build(t, "off xmlrpc uploads_php private_files user_lists")
	for _, c := range cases {
		if status, _ := guard.ask(http.MethodGet, c.target, "", c.headers); status != c.status {
			t.Errorf("%s: %d, want %d", c.target, status, c.status)
		}
		for _, open := range []guarded{watching, off} {
			if status, _ := open.ask(http.MethodGet, c.target, "", c.headers); status != 200 {
				t.Errorf("%s was refused with the rules off", c.target)
			}
		}
	}
}

func TestAllowedXMLRPC(t *testing.T) {
	guard := build(t, "xmlrpc_allow 192.0.2.0/24 2001:db8::1", "xmlrpc_allow private_ranges")
	for from, want := range map[string]int{
		"192.0.2.9:4000": 200, "[2001:db8::1]:4000": 200, "10.1.2.3:4000": 200, "[::ffff:192.0.2.9]:4000": 200,
		"198.51.100.1:4000": 403, "[2001:db8::2]:4000": 403,
	} {
		if status, _ := guard.ask(http.MethodPost, "/xmlrpc.php", from, nil); status != want {
			t.Errorf("%s: %d, want %d", from, status, want)
		}
	}
}

func (g guarded) try(from, password string) int {
	status, _ := g.ask(http.MethodPost, "/wp-login.php?pwd="+password, from, nil)
	return status
}

func TestLoginLimit(t *testing.T) {
	now := time.Unix(1798000000, 0)
	guard := build(t, "login_attempts 3")
	guard.now = func() time.Time { return now }

	for i := range 3 {
		if status := guard.try("192.0.2.1:1", "wrong"); status != 200 {
			t.Fatalf("attempt %d: %d", i+1, status)
		}
	}
	now = now.Add(4 * time.Minute)
	status, w := guard.ask(http.MethodPost, "/wp-login.php?pwd=right", "192.0.2.1:9", nil)
	if status != 429 || w.Header().Get("Retry-After") != "360" || !strings.Contains(w.Body.String(), "6 min") {
		t.Fatalf("got %d, %q, %q", status, w.Header().Get("Retry-After"), w.Body.String())
	}
	if guard.site.calls != 3 {
		t.Fatalf("WordPress was asked %d times", guard.site.calls)
	}
	_, w = guard.ask(http.MethodPost, "/wp-login.php", "192.0.2.1:9", map[string]string{"Accept-Language": "ar-EG,ar;q=0.9"})
	if !strings.Contains(w.Body.String(), "بعد 6 دقائق") {
		t.Fatalf("got %q", w.Body.String())
	}
	if status := guard.try("192.0.2.2:1", "wrong"); status != 200 {
		t.Fatal("another address was stopped")
	}
	if status, _ := guard.ask(http.MethodGet, "/wp-login.php", "192.0.2.1:1", nil); status != 200 {
		t.Fatal("opening the page was stopped")
	}
	now = now.Add(7 * time.Minute)
	if status := guard.try("192.0.2.1:1", "wrong"); status != 200 {
		t.Fatal("the count did not start again")
	}
}

func TestRightPasswordIsNotCounted(t *testing.T) {
	guard := build(t, "login_attempts 3")
	for i := range 10 {
		if status := guard.try("192.0.2.1:1", "right"); status != 302 {
			t.Fatalf("sign-in %d: %d", i+1, status)
		}
	}
}

// Someone with an account of their own must not clear their wrong guesses with it.
func TestOwnAccountDoesNotClearTheCount(t *testing.T) {
	guard := build(t, "login_attempts 4")
	passed := 0
	for range 20 {
		if guard.try("192.0.2.1:1", "wrong") == 200 {
			passed++
		}
		guard.try("192.0.2.1:1", "right")
	}
	if passed != 4 {
		t.Fatalf("%d guesses passed, want 4", passed)
	}
}

func TestSigningOutAndLostPasswordAreCounted(t *testing.T) {
	guard := build(t, "login_attempts 2")
	for i, want := range []int{200, 200, 429} {
		if status, _ := guard.ask(http.MethodPost, "/wp-login.php?action=logout", "192.0.2.1:1", nil); status != want {
			t.Fatalf("request %d: %d, want %d", i+1, status, want)
		}
	}
}

func TestManyAtTheSameMoment(t *testing.T) {
	guard := build(t, "login_attempts 5")
	var group sync.WaitGroup
	for range 200 {
		group.Go(func() { guard.try("192.0.2.1:1", "wrong") })
	}
	group.Wait()
	if guard.site.calls != 5 {
		t.Fatalf("WordPress was asked %d times, want 5", guard.site.calls)
	}
}

func TestLoginSettings(t *testing.T) {
	guard := build(t, "login_attempts 1", "login_allow 192.0.2.7", "login_paths /my-account/")
	for range 5 {
		if status := guard.try("192.0.2.7:1", "wrong"); status != 200 {
			t.Fatal("an allowed address was stopped")
		}
	}
	for i, want := range []int{200, 429} {
		if status, _ := guard.ask(http.MethodPost, "/en/my-account/", "192.0.2.8:1", nil); status != want {
			t.Fatalf("my-account, request %d: %d", i+1, status)
		}
	}

	guard = build(t, "login_attempts 0")
	for range 30 {
		guard.try("192.0.2.1:1", "wrong")
	}
	if guard.site.calls != 30 {
		t.Fatal("0 did not turn the limit off")
	}

	guard = build(t, "login_attempts 1", "report_only")
	for range 3 {
		guard.try("192.0.2.1:1", "wrong")
	}
	if guard.site.calls != 3 {
		t.Fatal("report_only refused a request")
	}
}

func TestWhatACountBelongsTo(t *testing.T) {
	same := [][2]string{{"2001:db8::1:2:3:4", "2001:db8::9"}, {"192.0.2.1", "::ffff:192.0.2.1"}, {"fe80::1%eth0", "fe80::2"}}
	for _, pair := range same {
		if network(pair[0]) != network(pair[1]) {
			t.Errorf("%s and %s are counted apart", pair[0], pair[1])
		}
	}
	if network("192.0.2.1") == network("192.0.2.2") || network("2001:db8::1") == network("2001:db8:0:1::1") {
		t.Error("two visitors are counted together")
	}
}

func TestMemoryIsBounded(t *testing.T) {
	now := time.Unix(1798000000, 0)
	a := newAttempts(3, time.Minute)
	for i := range maxAddresses + 500 {
		a.take(strconv.Itoa(i), now)
	}
	if len(a.counts) > maxAddresses {
		t.Fatalf("%d addresses kept", len(a.counts))
	}
	a.take("after", now.Add(2*time.Minute))
	if len(a.counts) != 1 {
		t.Fatalf("%d ended counts kept", len(a.counts)-1)
	}
}

func config(directives string) string {
	return `{
	skip_install_trust
	admin localhost:2999
	http_port 9080
	https_port 9443
	grace_period 1ns
	servers {
		trusted_proxies static 127.0.0.1/8
	}
}
http://localhost:9080 {
	` + directives + `
}`
}

func TestMistakes(t *testing.T) {
	for lines, message := range map[string]string{
		"xmlrpc_allow 192.0.2.0/33": "xmlrpc_allow",
		"login_allow office":        "login_allow",
		"login_attempts -1":         "login_attempts must be 0 or more",
		"login_attempts many":       "login_attempts must be 0 or more",
		"login_window soon":         "login_window must be a time",
		"login_window 10ms":         "login_window at least 1s",
		"login_paths /":             "is not a page",
		"off everything":            "there is no rule",
		"off":                       "wrong argument count",
		"report_only yes":           "wrong argument count",
		"block_xmlrpc":              "does not know",
	} {
		t.Run(lines, func(t *testing.T) {
			caddytest.AssertLoadError(t, config("wordpress_guard {\n"+lines+"\n}"), "caddyfile", message)
		})
	}
}

// The whole way: a Caddyfile, a running Caddy, and a site behind it.
func TestInCaddy(t *testing.T) {
	wordpress := &site{}
	behind := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { _ = wordpress.ServeHTTP(w, r) }))
	defer behind.Close()

	tester := caddytest.NewTester(t)
	tester.Client.CheckRedirect = func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }
	tester.InitServer(config(`
	wordpress_guard {
		login_attempts 2
	}
	rewrite /hidden-door /wp-login.php?{query}
	handle_errors {
		respond "{err.status_code} {err.message}"
	}
	reverse_proxy `+strings.TrimPrefix(behind.URL, "http://")), "caddyfile")

	ask := func(method, target, visitor string, status int, answer string) *http.Response {
		t.Helper()
		r, err := http.NewRequest(method, "http://localhost:9080"+target, nil)
		if err != nil {
			t.Fatal(err)
		}
		r.Header.Set("X-Forwarded-For", visitor)
		response, body := tester.AssertResponseCode(r, status), ""
		content := make([]byte, 200)
		n, _ := response.Body.Read(content)
		if body = string(content[:n]); !strings.Contains(body, answer) {
			t.Errorf("%s %s: %q", method, target, body)
		}
		return response
	}
	ask("GET", "/", "198.51.100.1", 200, "page")
	ask("POST", "/xmlrpc.php", "198.51.100.1", 403, "403 xmlrpc.php")
	ask("GET", "/.env", "198.51.100.1", 403, "403 private file")
	for range 5 {
		if ask("POST", "/wp-login.php?pwd=right", "198.51.100.1", 302, "").Header.Get("Set-Cookie") == "" {
			t.Fatal("the cookie did not come through")
		}
	}
	ask("POST", "/wp-login.php?pwd=wrong", "198.51.100.1", 200, "page")
	ask("POST", "/hidden-door?pwd=wrong", "198.51.100.1", 200, "page")
	if wait := ask("POST", "/wp-login.php?pwd=right", "198.51.100.1", 429, "Try again in 10 min").Header.Get("Retry-After"); wait != "600" {
		t.Errorf("Retry-After: %s", wait)
	}
	ask("POST", "/wp-login.php?pwd=wrong", "198.51.100.2", 200, "page")
}

func TestAdapt(t *testing.T) {
	caddytest.AssertAdapt(t, `example.com {
	wordpress_guard {
		login_attempts 20
		login_window   5m
		login_paths    my-account
		login_allow    203.0.113.0/24 private_ranges
		xmlrpc_allow   192.0.2.10
		off            user_lists
		report_only
	}
	reverse_proxy wordpress:80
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
											"handle": [
												{
													"handler": "wordpress_guard",
													"login_allow": [
														"203.0.113.0/24",
														"private_ranges"
													],
													"login_attempts": 20,
													"login_paths": [
														"my-account"
													],
													"login_window": 300000000000,
													"off": [
														"user_lists"
													],
													"report_only": true,
													"xmlrpc_allow": [
														"192.0.2.10"
													]
												},
												{
													"handler": "reverse_proxy",
													"upstreams": [
														{
															"dial": "wordpress:80"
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

func BenchmarkPage(b *testing.B) {
	guard := build(b)
	r := httptest.NewRequest(http.MethodGet, "/shop/some-product/?color=blue", nil)
	next := caddyhttp.HandlerFunc(func(http.ResponseWriter, *http.Request) error { return nil })
	for b.Loop() {
		_ = guard.ServeHTTP(httptest.NewRecorder(), r, next)
	}
}

func Example() {
	fmt.Println(segments("//Blog/./wp-content/../XMLRPC.php"))
	// Output: [blog xmlrpc.php]
}
