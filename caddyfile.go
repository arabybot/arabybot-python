package webhookverify

import (
	"github.com/caddyserver/caddy/v2"
	"github.com/caddyserver/caddy/v2/caddyconfig/caddyfile"
	"github.com/caddyserver/caddy/v2/caddyconfig/httpcaddyfile"
	"github.com/caddyserver/caddy/v2/modules/caddyhttp"
	"github.com/dustin/go-humanize"
)

func init() {
	httpcaddyfile.RegisterHandlerDirective("webhook_verify", parseCaddyfile)
	httpcaddyfile.RegisterDirectiveOrder("webhook_verify", httpcaddyfile.Before, "basic_auth")
}

func parseCaddyfile(h httpcaddyfile.Helper) (caddyhttp.MiddlewareHandler, error) {
	v := new(WebhookVerify)
	return v, v.UnmarshalCaddyfile(h.Dispenser)
}

// UnmarshalCaddyfile reads the directive:
//
//	webhook_verify [<matcher>] [meta|github|arabybot] {
//		secret       <keys...>
//		verify_token <token>
//		max_size     <size>
//		max_age      <duration>
//		report_only
//	}
func (v *WebhookVerify) UnmarshalCaddyfile(d *caddyfile.Dispenser) error {
	d.Next() // the name of the directive
	if d.NextArg() {
		v.Provider = d.Val()
	}
	if d.NextArg() {
		return d.ArgErr()
	}
	for d.NextBlock(0) {
		switch d.Val() {
		case "secret":
			keys := d.RemainingArgs()
			if len(keys) == 0 {
				return d.ArgErr()
			}
			v.Secrets = append(v.Secrets, keys...)
		case "verify_token":
			if !d.AllArgs(&v.VerifyToken) {
				return d.ArgErr()
			}
		case "max_size":
			var text string
			if !d.AllArgs(&text) {
				return d.ArgErr()
			}
			size, err := humanize.ParseBytes(text)
			if err != nil || size == 0 || size > 1<<40 {
				return d.Errf("max_size must be a size such as 3MiB, not %q", text)
			}
			v.MaxSize = int64(size)
		case "max_age":
			var text string
			if !d.AllArgs(&text) {
				return d.ArgErr()
			}
			age, err := caddy.ParseDuration(text)
			if err != nil || age <= 0 {
				return d.Errf("max_age must be a time such as 5m, not %q", text)
			}
			v.MaxAge = caddy.Duration(age)
		case "report_only":
			if d.NextArg() {
				return d.ArgErr()
			}
			v.ReportOnly = true
		default:
			return d.Errf("webhook_verify does not know %q", d.Val())
		}
	}
	return nil
}

var _ caddyfile.Unmarshaler = (*WebhookVerify)(nil)
