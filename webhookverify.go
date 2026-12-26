// Package webhookverify checks the signature of a webhook before Caddy passes
// the request on to the application.
package webhookverify

import (
	"bytes"
	"crypto/hmac"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/caddyserver/caddy/v2"
	"github.com/caddyserver/caddy/v2/modules/caddyhttp"
	"go.uber.org/zap"
)

func init() {
	caddy.RegisterModule(WebhookVerify{})
}

// verifiedHeader tells the application which sender was proved. A value that
// arrives from outside is always removed.
const verifiedHeader = "X-Webhook-Verified"

// sender is what the module knows about one kind of webhook.
type sender struct {
	signature string // the header with the signature
	timestamp string // the header with the time, when the time is signed too
	challenge bool   // whether the address is confirmed with a GET request first
	maxSize   int64  // the largest body this sender sends
}

var senders = map[string]sender{
	"meta":     {signature: "X-Hub-Signature-256", challenge: true, maxSize: 3 << 20},
	"github":   {signature: "X-Hub-Signature-256", maxSize: 25 << 20},
	"arabybot": {signature: "X-ArabyBot-Signature", timestamp: "X-ArabyBot-Timestamp", maxSize: 3 << 20},
}

// WebhookVerify checks that a webhook really came from its sender before the
// request reaches your application. It knows the webhooks of WhatsApp,
// Messenger, Instagram and every other Meta app, of GitHub, and of ArabyBot
// stores.
//
// Without this check, anyone who learns the address of a webhook can send it
// messages that never existed. The module compares the HMAC-SHA256 signature
// in the request with one it makes from the exact bytes of the body and your
// secret, in constant time. A request without a signature, with a wrong one or
// with a changed body gets the status 401 and goes no further. A body over the
// size limit gets 413. For Meta it also answers the GET request that confirms
// the address (`hub.challenge`).
//
// Requests that pass carry the header `X-Webhook-Verified` with the name of
// the sender. The same header from outside is removed.
//
// In the Caddyfile:
//
//	example.com {
//		webhook_verify /webhook/whatsapp* meta {
//			secret       {env.META_APP_SECRET}
//			verify_token {env.META_VERIFY_TOKEN}
//		}
//		reverse_proxy app:3000
//	}
//
// The subdirectives are `secret` (one or more keys, so a key can be changed
// without losing messages), `verify_token`, `max_size`, `max_age` and
// `report_only`, which refuses nothing and writes to the log what would have
// been refused.
//
// How messages, statuses and signatures of the WhatsApp API fit together:
// https://arabybot.com/guides/whatsapp-api-webhooks-developers?lang=en
type WebhookVerify struct {
	// Who sends the webhook: `meta` (the default), `github` or `arabybot`.
	Provider string `json:"provider,omitempty"`

	// The keys a signature may be made with. For Meta this is the App Secret,
	// for GitHub the secret of the webhook. Two keys let you change one
	// without losing messages. Placeholders such as `{env.META_APP_SECRET}`
	// and `{file./run/secrets/meta_app_secret}` are read when the
	// configuration is loaded.
	Secrets []string `json:"secrets,omitempty"`

	// The token you typed in Meta's settings next to the address. With it the
	// module answers Meta's confirmation request itself. Without it your
	// application answers. Placeholders are allowed.
	VerifyToken string `json:"verify_token,omitempty"`

	// The largest body in bytes. The default is 3 MiB, for `github` 25 MiB.
	MaxSize int64 `json:"max_size,omitempty"`

	// How old a request may be, for senders that sign the time (`arabybot`).
	// The default is 5 minutes.
	MaxAge caddy.Duration `json:"max_age,omitempty"`

	// Lets every request pass and writes to the log what would have been
	// refused. A request that passed only because of this has no
	// `X-Webhook-Verified`.
	ReportOnly bool `json:"report_only,omitempty"`

	sender      sender
	secrets     [][]byte
	verifyToken []byte
	logger      *zap.Logger
	now         func() time.Time
}

// CaddyModule returns the Caddy module information.
func (WebhookVerify) CaddyModule() caddy.ModuleInfo {
	return caddy.ModuleInfo{
		ID:  "http.handlers.webhook_verify",
		New: func() caddy.Module { return new(WebhookVerify) },
	}
}

// Provision reads the keys. A key that is missing or empty is an error, so a
// mistake in the configuration never opens the route.
func (v *WebhookVerify) Provision(ctx caddy.Context) error {
	v.logger = ctx.Logger()
	v.now = time.Now

	if v.Provider == "" {
		v.Provider = "meta"
	}
	known := false
	if v.sender, known = senders[v.Provider]; !known {
		return fmt.Errorf("provider must be meta, github or arabybot, not %q", v.Provider)
	}
	if v.MaxSize == 0 {
		v.MaxSize = v.sender.maxSize
	}
	if v.MaxAge == 0 {
		v.MaxAge = caddy.Duration(5 * time.Minute)
	}

	repl := caddy.NewReplacer()
	v.secrets = nil
	for i, value := range v.Secrets {
		key, err := read(repl, value)
		if err != nil {
			return fmt.Errorf("secret %d: %w", i+1, err)
		}
		v.secrets = append(v.secrets, key)
	}
	if v.VerifyToken != "" {
		token, err := read(repl, v.VerifyToken)
		if err != nil {
			return fmt.Errorf("verify_token: %w", err)
		}
		v.verifyToken = token
	}
	return nil
}

func read(repl *caddy.Replacer, value string) ([]byte, error) {
	text, err := repl.ReplaceOrErr(value, true, true)
	if err != nil {
		return nil, err
	}
	if text = strings.TrimSpace(text); text == "" {
		return nil, errors.New("is empty")
	}
	return []byte(text), nil
}

// Validate refuses settings that would check nothing.
func (v *WebhookVerify) Validate() error {
	if len(v.secrets) == 0 {
		return errors.New("no secret to check signatures with")
	}
	if len(v.verifyToken) > 0 && !v.sender.challenge {
		return fmt.Errorf("verify_token is only for meta, not for %s", v.Provider)
	}
	if v.MaxSize < 0 || v.MaxAge < 0 {
		return errors.New("max_size and max_age must be more than 0")
	}
	return nil
}

func (v *WebhookVerify) ServeHTTP(w http.ResponseWriter, r *http.Request, next caddyhttp.Handler) error {
	r.Header.Del(verifiedHeader)

	if v.sender.challenge && r.Method == http.MethodGet {
		if len(v.verifyToken) == 0 {
			return next.ServeHTTP(w, r)
		}
		return v.confirm(w, r, next)
	}
	if r.Method != http.MethodPost {
		return v.refuse(w, r, next, http.StatusMethodNotAllowed, "only POST is accepted")
	}

	body, status, reason := v.read(r)
	if status == 0 {
		reason = v.check(r, body)
		status = http.StatusUnauthorized
	}
	if reason != "" {
		return v.refuse(w, r, next, status, reason)
	}
	r.Header.Set(verifiedHeader, v.Provider)
	return next.ServeHTTP(w, r)
}

// confirm answers the request Meta sends when the address is saved in the app:
// GET ?hub.mode=subscribe&hub.verify_token=…&hub.challenge=…
func (v *WebhookVerify) confirm(w http.ResponseWriter, r *http.Request, next caddyhttp.Handler) error {
	query := r.URL.Query()
	if query.Get("hub.mode") != "subscribe" {
		return v.refuse(w, r, next, http.StatusForbidden, "not a confirmation request")
	}
	// Hashed first, so the comparison does not depend on the length either.
	given, wanted := sha256.Sum256([]byte(query.Get("hub.verify_token"))), sha256.Sum256(v.verifyToken)
	if subtle.ConstantTimeCompare(given[:], wanted[:]) != 1 {
		return v.refuse(w, r, next, http.StatusForbidden, "the verify token is different")
	}
	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	_, err := io.WriteString(w, query.Get("hub.challenge"))
	return err
}

// read takes the body and puts it back, because the signature covers the exact
// bytes. A status other than 0 comes with the reason for refusing.
func (v *WebhookVerify) read(r *http.Request) ([]byte, int, string) {
	if r.ContentLength > v.MaxSize {
		return nil, http.StatusRequestEntityTooLarge, "the body is too large"
	}
	body, err := io.ReadAll(io.LimitReader(r.Body, v.MaxSize+1))
	if err != nil {
		return nil, http.StatusBadRequest, "the body could not be read"
	}
	if int64(len(body)) > v.MaxSize {
		// With report_only nothing may be lost: the part that was read goes back in front of the rest.
		r.Body = joined{io.MultiReader(bytes.NewReader(body), r.Body), r.Body}
		return nil, http.StatusRequestEntityTooLarge, "the body is too large"
	}
	_ = r.Body.Close()
	r.Body = io.NopCloser(bytes.NewReader(body))
	r.ContentLength = int64(len(body))
	r.TransferEncoding = nil
	r.Header.Set("Content-Length", strconv.Itoa(len(body)))
	return body, 0, ""
}

type joined struct {
	io.Reader
	io.Closer
}

// check gives the reason a signature is not accepted, or nothing.
func (v *WebhookVerify) check(r *http.Request, body []byte) string {
	signed := body
	if v.sender.timestamp != "" {
		stamp := r.Header.Get(v.sender.timestamp)
		sent, err := strconv.ParseInt(stamp, 10, 64)
		if err != nil {
			return "the timestamp is missing"
		}
		if age := v.now().Sub(time.Unix(sent, 0)).Abs(); age > time.Duration(v.MaxAge) {
			return "the request is too old"
		}
		signed = append([]byte(stamp+"."), body...)
	}

	value := r.Header.Get(v.sender.signature)
	if value == "" {
		return "the signature is missing"
	}
	digits, prefixed := strings.CutPrefix(value, "sha256=")
	given, err := hex.DecodeString(digits)
	if err != nil || !prefixed {
		return "the signature is not readable"
	}
	for _, secret := range v.secrets {
		mac := hmac.New(sha256.New, secret)
		_, _ = mac.Write(signed)
		if hmac.Equal(mac.Sum(nil), given) {
			return ""
		}
	}
	return "the signature is wrong"
}

func (v *WebhookVerify) refuse(w http.ResponseWriter, r *http.Request, next caddyhttp.Handler, status int, reason string) error {
	client, _ := caddyhttp.GetVar(r.Context(), caddyhttp.ClientIPVarKey).(string)
	v.logger.Warn("webhook refused",
		zap.String("reason", reason),
		zap.String("method", r.Method),
		zap.String("path", r.URL.Path),
		zap.String("client_ip", client),
		zap.Bool("report_only", v.ReportOnly))
	if v.ReportOnly {
		return next.ServeHTTP(w, r)
	}
	if status == http.StatusMethodNotAllowed {
		w.Header().Set("Allow", http.MethodPost)
	}
	return caddyhttp.Error(status, errors.New(reason))
}

// Interface guards
var (
	_ caddy.Provisioner           = (*WebhookVerify)(nil)
	_ caddy.Validator             = (*WebhookVerify)(nil)
	_ caddyhttp.MiddlewareHandler = (*WebhookVerify)(nil)
)
