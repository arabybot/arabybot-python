// Package wordpressguard stops the requests that bots send to every WordPress
// site before they reach PHP.
package wordpressguard

import (
	"errors"
	"fmt"
	"net"
	"net/http"
	"net/netip"
	"net/url"
	"path"
	"slices"
	"strings"
	"time"

	"github.com/caddyserver/caddy/v2"
	"github.com/caddyserver/caddy/v2/modules/caddyhttp"
	"go.uber.org/zap"
)

func init() {
	caddy.RegisterModule(WordPressGuard{})
}

// The rules that can be turned off by name.
const (
	ruleXMLRPC       = "xmlrpc"
	ruleUploadsPHP   = "uploads_php"
	rulePrivateFiles = "private_files"
	ruleUserLists    = "user_lists"
)

var rules = []string{ruleXMLRPC, ruleUploadsPHP, rulePrivateFiles, ruleUserLists}

// WordPressGuard answers the requests that bots send to every WordPress site,
// before PHP and the database wake up for them.
//
// It refuses `xmlrpc.php`, PHP files inside `wp-content/uploads`, private files
// (`.env`, `.git`, copies of `wp-config.php`, `debug.log`, database dumps) and
// the two addresses that give usernames to visitors who are not signed in. It
// also limits failed sign-ins: after 10 in 10 minutes from one address, the
// next ones get the status 429 with the time to wait. A right password is not
// counted, because the module reads from WordPress's own answer whether the
// sign-in worked. An office where thirty people sign in from one address does
// not lock itself out.
//
// It needs no plugin inside WordPress, no database and no account, and works
// with `php_fastcgi` as well as with a WordPress behind `reverse_proxy`.
//
// In the Caddyfile:
//
//	example.com {
//		root * /var/www/wordpress
//		wordpress_guard
//		php_fastcgi unix//run/php/php-fpm.sock
//		file_server
//	}
//
// Every setting has a default. With all of them:
//
//	wordpress_guard {
//		login_attempts 10
//		login_window   10m
//		login_paths    my-account
//		login_allow    203.0.113.0/24
//		xmlrpc_allow   192.0.2.10
//		off            user_lists
//		report_only
//	}
//
// On a site that is already busy, begin with `report_only`: nothing is refused,
// and the log shows what would have been.
//
// Behind a CDN or a load balancer, set Caddy's own `trusted_proxies`, so that
// each visitor has their own address here.
//
// What to do for a WordPress site besides this, step by step:
// https://arabyhost.com/en/guides/secure-wordpress/
type WordPressGuard struct {
	// Rules to turn off: `xmlrpc`, `uploads_php`, `private_files`, `user_lists`.
	Off []string `json:"off,omitempty"`

	// How many failed sign-ins one address may make in the window. The default
	// is 10. With 0 there is no limit. An IPv6 visitor counts by their /64.
	LoginAttempts *int `json:"login_attempts,omitempty"`

	// The time after which the count starts again. The default is 10 minutes.
	LoginWindow caddy.Duration `json:"login_window,omitempty"`

	// Other sign-in pages to count beside `wp-login.php`, such as `my-account`
	// in WooCommerce. Every form sent on such a page counts, saving an address
	// included, so choose a higher number of attempts with it.
	LoginPaths []string `json:"login_paths,omitempty"`

	// Addresses or ranges without a sign-in limit. `private_ranges` stands for
	// all private networks.
	LoginAllow []string `json:"login_allow,omitempty"`

	// Addresses or ranges that may still use `xmlrpc.php`, for example those of
	// Jetpack.
	XMLRPCAllow []string `json:"xmlrpc_allow,omitempty"`

	// Lets every request pass and writes to the log what would have been refused.
	ReportOnly bool `json:"report_only,omitempty"`

	loginAllow  []netip.Prefix
	xmlrpcAllow []netip.Prefix
	loginPaths  [][]string
	logins      *attempts
	logger      *zap.Logger
	now         func() time.Time
}

// CaddyModule returns the Caddy module information.
func (WordPressGuard) CaddyModule() caddy.ModuleInfo {
	return caddy.ModuleInfo{
		ID:  "http.handlers.wordpress_guard",
		New: func() caddy.Module { return new(WordPressGuard) },
	}
}

// Provision reads the settings and fills in the defaults.
func (g *WordPressGuard) Provision(ctx caddy.Context) error {
	g.logger = ctx.Logger()
	g.now = time.Now

	var err error
	if g.loginAllow, err = prefixes("login_allow", g.LoginAllow); err != nil {
		return err
	}
	if g.xmlrpcAllow, err = prefixes("xmlrpc_allow", g.XMLRPCAllow); err != nil {
		return err
	}

	limit := 10
	if g.LoginAttempts != nil {
		limit = *g.LoginAttempts
	}
	if g.LoginWindow == 0 {
		g.LoginWindow = caddy.Duration(10 * time.Minute)
	}
	if limit < 0 || time.Duration(g.LoginWindow) < time.Second {
		return errors.New("login_attempts must be 0 or more, and login_window at least 1s")
	}
	g.logins, g.loginPaths = nil, nil
	if limit > 0 {
		g.logins = newAttempts(limit, time.Duration(g.LoginWindow))
		g.loginPaths = [][]string{{"wp-login.php"}}
		for _, extra := range g.LoginPaths {
			parts := segments(extra)
			if len(parts) == 0 {
				return fmt.Errorf("login_paths: %q is not a page", extra)
			}
			g.loginPaths = append(g.loginPaths, parts)
		}
	}
	return nil
}

// Validate refuses the name of a rule that does not exist.
func (g *WordPressGuard) Validate() error {
	for _, rule := range g.Off {
		if !slices.Contains(rules, rule) {
			return fmt.Errorf("off: there is no rule %q, only %s", rule, strings.Join(rules, ", "))
		}
	}
	return nil
}

func prefixes(field string, values []string) ([]netip.Prefix, error) {
	var list []netip.Prefix
	for _, value := range values {
		expressions := []string{value}
		if value == "private_ranges" {
			expressions = caddyhttp.PrivateRangesCIDR()
		}
		for _, expression := range expressions {
			prefix, err := caddyhttp.CIDRExpressionToPrefix(expression)
			if err != nil {
				return nil, fmt.Errorf("%s: %w", field, err)
			}
			list = append(list, prefix)
		}
	}
	return list, nil
}

func contain(list []netip.Prefix, address string) bool {
	ip, err := netip.ParseAddr(address)
	if err != nil {
		return false
	}
	ip = ip.Unmap().WithZone("")
	return slices.ContainsFunc(list, func(p netip.Prefix) bool { return p.Contains(ip) })
}

func (g *WordPressGuard) ServeHTTP(w http.ResponseWriter, r *http.Request, next caddyhttp.Handler) error {
	parts := segments(r.URL.Path)

	if reason := g.forbidden(r, parts); reason != "" {
		g.report(r, reason)
		if !g.ReportOnly {
			return caddyhttp.Error(http.StatusForbidden, errors.New(reason))
		}
	}
	if g.logins != nil && r.Method == http.MethodPost && g.isLogin(parts) {
		return g.login(w, r, next)
	}
	return next.ServeHTTP(w, r)
}

func (g *WordPressGuard) isLogin(parts []string) bool {
	for _, page := range g.loginPaths {
		for i := 0; i+len(page) <= len(parts); i++ {
			if slices.Equal(parts[i:i+len(page)], page) {
				return true
			}
		}
	}
	return false
}

func (g *WordPressGuard) on(rule string) bool { return !slices.Contains(g.Off, rule) }

// forbidden gives the reason a request is refused, or nothing.
func (g *WordPressGuard) forbidden(r *http.Request, parts []string) string {
	// Every part, because PHP also runs xmlrpc.php for /xmlrpc.php/anything.
	if g.on(ruleXMLRPC) && slices.Contains(parts, "xmlrpc.php") && !contain(g.xmlrpcAllow, client(r)) {
		return "xmlrpc.php"
	}
	if g.on(ruleUploadsPHP) && phpInUploads(parts) {
		return "PHP file in uploads"
	}
	if g.on(rulePrivateFiles) && private(parts) {
		return "private file"
	}
	if g.on(ruleUserLists) && listsUsers(r, parts) {
		return "list of users"
	}
	return ""
}

// segments reads a path the way a web server does: "//" and "/./" are nothing,
// ".." goes up, and the case of the letters does not matter.
func segments(target string) []string {
	target = strings.ReplaceAll(target, "\\", "/")
	target = strings.Trim(path.Clean("/"+target), "/")
	if target == "" {
		return nil
	}
	parts := strings.Split(strings.ToLower(target), "/")
	for i, part := range parts {
		parts[i] = strings.TrimRight(part, " .\x00")
	}
	return parts
}

func phpInUploads(parts []string) bool {
	for i := 0; i+1 < len(parts); i++ {
		if parts[i] != "wp-content" || parts[i+1] != "uploads" {
			continue
		}
		inside := parts[i+2:]
		// A folder: php_fastcgi would run the index.php in it.
		if len(inside) == 0 || !strings.Contains(inside[len(inside)-1], ".") {
			return true
		}
		return slices.ContainsFunc(inside, runsAsPHP)
	}
	return false
}

func runsAsPHP(name string) bool {
	switch path.Ext(name) {
	case ".php", ".php3", ".php4", ".php5", ".php7", ".php8", ".phtml", ".pht", ".phps", ".phar":
		return true
	}
	return false
}

func private(parts []string) bool {
	for i, part := range parts {
		// .env, .git, .htaccess, .user.ini, .wp-config.php.swp … but .well-known is public by design.
		if strings.HasPrefix(part, ".") && (i > 0 || part != ".well-known") {
			return true
		}
		if configCopy(part) {
			return true
		}
	}
	if len(parts) == 0 {
		return false
	}

	last := parts[len(parts)-1]
	if last == "debug.log" && slices.Contains(parts, "wp-content") {
		return true
	}
	for _, end := range []string{".sql", ".sql.gz", ".sql.zip", ".sql.bz2", ".sql.xz", ".sql.tar.gz"} {
		if strings.HasSuffix(last, end) {
			return true
		}
	}
	return false
}

// configCopy finds wp-config.php and every copy of it: wp-config.php.bak,
// wp-config.old, wp-config.php~. A post named "wp-config-explained" is not one.
func configCopy(name string) bool {
	if !strings.HasPrefix(name, "wp-config") || strings.HasSuffix(name, ".html") || strings.HasSuffix(name, ".htm") {
		return false
	}
	return strings.ContainsAny(name, ".~")
}

func listsUsers(r *http.Request, parts []string) bool {
	query := r.URL.Query()

	rest := ""
	if i := slices.Index(parts, "wp-json"); i >= 0 {
		rest = strings.Join(parts[i+1:], "/")
	}
	if route := query.Get("rest_route"); route != "" {
		rest = strings.Join(segments(route), "/")
	}
	users := rest == "wp/v2/users" || strings.HasPrefix(rest, "wp/v2/users/")

	author := !slices.Contains(parts, "wp-admin") && slices.ContainsFunc(authors(query), isNumber)
	return (users || author) && !signedIn(r)
}

// authors collects ?author=1 and ?author[]=1, which PHP reads as the same field.
func authors(query url.Values) []string {
	var values []string
	for name, list := range query {
		if name == "author" || strings.HasPrefix(name, "author[") {
			values = append(values, list...)
		}
	}
	return values
}

func isNumber(value string) bool {
	value = strings.TrimSpace(value)
	return value != "" && strings.Trim(value, "0123456789") == ""
}

// signedIn only decides whether WordPress itself is asked. It is not a proof:
// WordPress checks the cookie or the application password after this.
func signedIn(r *http.Request) bool {
	if r.Header.Get("Authorization") != "" {
		return true
	}
	return slices.ContainsFunc(r.Cookies(), func(c *http.Cookie) bool {
		return strings.HasPrefix(c.Name, "wordpress_logged_in_")
	})
}

// client is the visitor's address as Caddy sees it, with trusted_proxies in mind.
func client(r *http.Request) string {
	if address, ok := caddyhttp.GetVar(r.Context(), caddyhttp.ClientIPVarKey).(string); ok && address != "" {
		return address
	}
	if host, _, err := net.SplitHostPort(r.RemoteAddr); err == nil {
		return host
	}
	return r.RemoteAddr
}

func (g *WordPressGuard) report(r *http.Request, reason string) {
	g.logger.Info("request refused",
		zap.String("reason", reason),
		zap.String("method", r.Method),
		zap.String("path", r.URL.Path),
		zap.String("client_ip", client(r)),
		zap.Bool("report_only", g.ReportOnly))
}

// Interface guards
var (
	_ caddy.Provisioner           = (*WordPressGuard)(nil)
	_ caddy.Validator             = (*WordPressGuard)(nil)
	_ caddyhttp.MiddlewareHandler = (*WordPressGuard)(nil)
)
