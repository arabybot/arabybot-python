package wordpressguard

import (
	"strconv"

	"github.com/caddyserver/caddy/v2"
	"github.com/caddyserver/caddy/v2/caddyconfig/caddyfile"
	"github.com/caddyserver/caddy/v2/caddyconfig/httpcaddyfile"
	"github.com/caddyserver/caddy/v2/modules/caddyhttp"
)

func init() {
	httpcaddyfile.RegisterHandlerDirective("wordpress_guard", parseCaddyfile)
	// After the rewrites, so that the check sees the path WordPress gets.
	httpcaddyfile.RegisterDirectiveOrder("wordpress_guard", httpcaddyfile.Before, "basic_auth")
}

func parseCaddyfile(h httpcaddyfile.Helper) (caddyhttp.MiddlewareHandler, error) {
	g := new(WordPressGuard)
	return g, g.UnmarshalCaddyfile(h.Dispenser)
}

// UnmarshalCaddyfile reads the directive:
//
//	wordpress_guard [<matcher>] {
//		login_attempts <number>
//		login_window   <duration>
//		login_paths    <paths...>
//		login_allow    <ranges...>
//		xmlrpc_allow   <ranges...>
//		off            <rules...>
//		report_only
//	}
func (g *WordPressGuard) UnmarshalCaddyfile(d *caddyfile.Dispenser) error {
	d.Next() // the name of the directive
	if d.NextArg() {
		return d.ArgErr()
	}
	lists := map[string]*[]string{
		"login_paths":  &g.LoginPaths,
		"login_allow":  &g.LoginAllow,
		"xmlrpc_allow": &g.XMLRPCAllow,
		"off":          &g.Off,
	}
	for d.NextBlock(0) {
		name := d.Val()
		if list, ok := lists[name]; ok {
			values := d.RemainingArgs()
			if len(values) == 0 {
				return d.ArgErr()
			}
			*list = append(*list, values...)
			continue
		}
		var text string
		switch name {
		case "login_attempts":
			if !d.AllArgs(&text) {
				return d.ArgErr()
			}
			number, err := strconv.Atoi(text)
			if err != nil || number < 0 {
				return d.Errf("login_attempts must be 0 or more, not %q", text)
			}
			g.LoginAttempts = &number
		case "login_window":
			if !d.AllArgs(&text) {
				return d.ArgErr()
			}
			window, err := caddy.ParseDuration(text)
			if err != nil || window <= 0 {
				return d.Errf("login_window must be a time such as 10m, not %q", text)
			}
			g.LoginWindow = caddy.Duration(window)
		case "report_only":
			if d.NextArg() {
				return d.ArgErr()
			}
			g.ReportOnly = true
		default:
			return d.Errf("wordpress_guard does not know %q", name)
		}
	}
	return nil
}

var _ caddyfile.Unmarshaler = (*WordPressGuard)(nil)
