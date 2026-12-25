package main

import (
	"context"
	"errors"
	"net"
	"net/http"
	"time"

	arabybot "github.com/arabybot/arabybot-go"
)

// fate says what becomes of a message after it was tried.
type fate int

const (
	sent    fate = iota // WhatsApp has it, or it waits its turn at ArabyBot
	failed              // it can never be sent as it is, or it was tried long enough
	account             // the fault is the account's, not the message's: every other message would meet it too
	stopped             // the program is ending
)

// waits are the pauses between the tries of one message. Even at their longest they stay well under RabbitMQ's 30
// minutes, after which it takes an unacknowledged message back and closes the channel.
var waits = []time.Duration{5 * time.Second, 15 * time.Second, 30 * time.Second, time.Minute, 2 * time.Minute, 3 * time.Minute}

const longestWait = 3 * time.Minute

type sender struct {
	client *arabybot.Client
	waits  []time.Duration
}

// send tries a message until its fate is known.
func (s *sender) send(ctx context.Context, m *message) (*arabybot.Sent, fate, error) {
	for try := 0; ; try++ {
		answer, err := s.once(ctx, m)
		if err == nil {
			return answer, sent, nil
		}
		if ctx.Err() != nil {
			return nil, stopped, err
		}

		pause := time.Duration(0)
		var refusal *arabybot.Error
		switch {
		case errors.As(err, &refusal) && isAccount(refusal):
			return nil, account, err
		case errors.As(err, &refusal) && !refusal.Temporary():
			return nil, failed, err
		case refusal != nil:
			pause = min(refusal.RetryAfter, longestWait)
		case m.Reference == "" && !neverLeft(err):
			// The connection broke after the request left. The message may have arrived, and without a reference a
			// second try could send it twice.
			return nil, failed, errors.New("no answer came, so the message may have arrived; with a reference it would have been tried again")
		}
		if try >= len(s.waits) {
			return nil, failed, err
		}
		if !sleep(ctx, max(pause, s.waits[try])) {
			return nil, stopped, err
		}
	}
}

func (s *sender) once(ctx context.Context, m *message) (*arabybot.Sent, error) {
	if m.Text != "" {
		return s.client.SendText(ctx, m.text())
	}

	return s.client.SendTemplate(ctx, m.template())
}

// isAccount tells a refused key, a plan without Developer tools and an ended subscription from the monthly limit, which
// a message does not outlive by waiting.
func isAccount(e *arabybot.Error) bool {
	return e.Status == http.StatusUnauthorized || e.Status == http.StatusForbidden || e.Code == "SUBSCRIPTION_EXPIRED"
}

// neverLeft is true when no connection was made at all.
func neverLeft(err error) bool {
	var op *net.OpError
	var dns *net.DNSError

	return errors.As(err, &dns) || (errors.As(err, &op) && op.Op == "dial")
}

// sleep reports false when the program ends first.
func sleep(ctx context.Context, d time.Duration) bool {
	timer := time.NewTimer(d)
	defer timer.Stop()
	select {
	case <-ctx.Done():
		return false
	case <-timer.C:
		return true
	}
}
