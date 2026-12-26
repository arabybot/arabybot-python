package wordpressguard

import (
	"fmt"
	"io"
	"net/http"
	"net/netip"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/caddyserver/caddy/v2/modules/caddyhttp"
)

// maxAddresses bounds the memory a flood from many addresses can take.
const maxAddresses = 20000

// login lets a sign-in through and counts it. The attempt is counted before
// WordPress answers, so a thousand attempts at the same moment are counted too,
// and it is given back when WordPress signs the visitor in.
//
// Only that one attempt is given back. Clearing the whole count would let an
// attacker with an account of their own start again after every guess.
func (g *WordPressGuard) login(w http.ResponseWriter, r *http.Request, next caddyhttp.Handler) error {
	address := client(r)
	if contain(g.loginAllow, address) {
		return next.ServeHTTP(w, r)
	}

	key := network(address)
	wait := g.logins.take(key, g.now())
	if wait > 0 {
		g.report(r, "too many failed sign-ins")
		if !g.ReportOnly {
			return tooMany(w, r, wait)
		}
	}

	watch := &watcher{ResponseWriterWrapper: &caddyhttp.ResponseWriterWrapper{ResponseWriter: w}}
	err := next.ServeHTTP(watch, r)
	if wait == 0 && watch.welcomed() {
		g.logins.giveBack(key)
	}
	return err
}

// network is what the count belongs to: an IPv4 address, or the /64 an IPv6
// visitor has to themselves.
func network(address string) string {
	ip, err := netip.ParseAddr(address)
	if err != nil {
		return address
	}
	if ip = ip.Unmap().WithZone(""); ip.Is4() {
		return ip.String()
	}
	block, _ := ip.Prefix(64)
	return block.String()
}

func tooMany(w http.ResponseWriter, r *http.Request, wait time.Duration) error {
	seconds := int((wait + time.Second - 1) / time.Second)
	minutes := (seconds + 59) / 60
	text := fmt.Sprintf("Too many failed sign-ins. Try again in %d min.\n", minutes)
	if strings.HasPrefix(strings.ToLower(r.Header.Get("Accept-Language")), "ar") {
		text = "محاولات دخول كثيرة لم تنجح. حاول مرة أخرى بعد " + arabicMinutes(minutes) + ".\n"
	}
	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Retry-After", strconv.Itoa(seconds))
	w.WriteHeader(http.StatusTooManyRequests)
	_, err := io.WriteString(w, text)
	return err
}

func arabicMinutes(minutes int) string {
	switch {
	case minutes == 1:
		return "دقيقة"
	case minutes == 2:
		return "دقيقتين"
	case minutes <= 10:
		return strconv.Itoa(minutes) + " دقائق"
	}
	return strconv.Itoa(minutes) + " دقيقة"
}

// watcher sees whether WordPress set the cookie of a signed-in visitor.
type watcher struct {
	*caddyhttp.ResponseWriterWrapper
	signedIn bool
	seen     bool
}

func (w *watcher) look() {
	if w.seen {
		return
	}
	w.seen = true
	for _, cookie := range w.Header().Values("Set-Cookie") {
		name, value, _ := strings.Cut(cookie, "=")
		value, _, _ = strings.Cut(value, ";")
		// Signing out sends the same cookie with an empty value.
		if strings.HasPrefix(name, "wordpress_logged_in_") && strings.Trim(value, " +%20") != "" {
			w.signedIn = true
		}
	}
}

func (w *watcher) WriteHeader(status int) {
	if status >= http.StatusOK {
		w.look()
	}
	w.ResponseWriterWrapper.WriteHeader(status)
}

func (w *watcher) Write(content []byte) (int, error) {
	w.look()
	return w.ResponseWriterWrapper.Write(content)
}

func (w *watcher) welcomed() bool {
	w.look()
	return w.signedIn
}

// attempts counts by address in a fixed window.
type attempts struct {
	mu     sync.Mutex
	limit  int
	window time.Duration
	counts map[string]*count
	swept  time.Time
}

type count struct {
	used int
	ends time.Time
}

func newAttempts(limit int, window time.Duration) *attempts {
	return &attempts{limit: limit, window: window, counts: map[string]*count{}}
}

// take uses one attempt. It returns how long to wait when none is left.
func (a *attempts) take(key string, now time.Time) time.Duration {
	a.mu.Lock()
	defer a.mu.Unlock()

	entry, found := a.counts[key]
	if !found || !now.Before(entry.ends) {
		if !found && len(a.counts) >= maxAddresses {
			a.makeRoom(now)
		}
		a.counts[key] = &count{used: 1, ends: now.Add(a.window)}
		return 0
	}
	if entry.used >= a.limit {
		return entry.ends.Sub(now)
	}
	entry.used++
	return 0
}

func (a *attempts) giveBack(key string) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if entry, found := a.counts[key]; found && entry.used > 0 {
		entry.used--
	}
}

// makeRoom drops the counts that ended, at most every ten seconds because it
// reads them all. When the table is still full, any one entry makes room.
func (a *attempts) makeRoom(now time.Time) {
	if now.Sub(a.swept) >= 10*time.Second {
		a.swept = now
		for key, entry := range a.counts {
			if !now.Before(entry.ends) {
				delete(a.counts, key)
			}
		}
	}
	if len(a.counts) < maxAddresses {
		return
	}
	for key := range a.counts {
		delete(a.counts, key)
		return
	}
}
