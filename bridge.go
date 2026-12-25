package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"sync"
	"sync/atomic"
	"time"

	arabybot "github.com/arabybot/arabybot-go"
	amqp "github.com/rabbitmq/amqp091-go"
)

const consumer = "rabbitmq-whatsapp"

type bridge struct {
	url         string
	queue       string
	failedQueue string
	from        string
	workers     int
	sender      *sender
	log         *log.Logger
	// reconnect and recheck are the first pauses after a lost connection and after a refused account
	reconnect time.Duration
	recheck   time.Duration

	taking atomic.Bool
}

// errAccount ends a session: the messages in hand go back to the queue, and none is taken until the account works again.
var errAccount = errors.New("the account cannot send")

// run takes messages until the context ends. It comes back from lost connections by itself.
func (b *bridge) run(ctx context.Context) error {
	pause := b.reconnect
	for ctx.Err() == nil {
		began := time.Now()
		err := b.session(ctx)
		b.taking.Store(false)

		var missing *amqp.Error
		switch {
		case ctx.Err() != nil:
			return nil
		case errors.Is(err, errAccount):
			b.log.Printf("%v. The messages wait in %q until this is settled.", err, b.queue)
			if !b.settled(ctx) {
				return nil
			}
			b.log.Print("the account can send again")

			continue
		case errors.As(err, &missing) && missing.Code == amqp.NotFound:
			return fmt.Errorf("%s: create the queue first, with the settings your publishers expect", missing.Reason)
		case errors.As(err, &missing) && (missing.Code == amqp.AccessRefused || missing.Code == amqp.PreconditionFailed || missing.Code == amqp.NotAllowed):
			return missing
		}
		if time.Since(began) > time.Minute {
			pause = b.reconnect
		}
		b.log.Printf("RabbitMQ: %v; trying again in %s", err, pause)
		if !sleep(ctx, pause) {
			return nil
		}
		pause = min(2*pause, 30*time.Second)
	}

	return nil
}

// settled waits until the key is accepted again, and reports false when the program ends first.
func (b *bridge) settled(ctx context.Context) bool {
	for pause := b.recheck; sleep(ctx, pause); pause = min(2*pause, 10*time.Minute) {
		if _, err := b.sender.client.Me(ctx); err == nil {
			return true
		}
	}

	return false
}

// session is one connection to RabbitMQ.
func (b *bridge) session(ctx context.Context) error {
	config := amqp.Config{Heartbeat: 10 * time.Second, Properties: amqp.Table{"connection_name": consumer}}
	connection, err := amqp.DialConfig(b.url, config)
	if err != nil {
		return err
	}
	defer connection.Close()

	out, err := newPublisher(connection, b.failedQueue)
	if err != nil {
		return err
	}
	in, err := connection.Channel()
	if err != nil {
		return err
	}
	if _, err := in.QueueDeclarePassive(b.queue, true, false, false, false, nil); err != nil {
		return err
	}
	if err := in.Qos(b.workers, 0, false); err != nil {
		return err
	}
	lost := connection.NotifyClose(make(chan *amqp.Error, 1))
	closed := in.NotifyClose(make(chan *amqp.Error, 1))
	deliveries, err := in.Consume(b.queue, consumer, false, false, false, false, nil)
	if err != nil {
		return err
	}
	b.taking.Store(true)
	b.log.Printf("taking messages from %q", b.queue)

	// Ending the session ends the waits between tries; a request that is on its way to ArabyBot is let through.
	session, end := context.WithCancelCause(ctx)
	defer end(nil)
	var hands sync.WaitGroup
	for range b.workers {
		hands.Add(1)
		go func() {
			defer hands.Done()
			for delivery := range deliveries {
				if session.Err() != nil {
					continue // it was never acknowledged, so it goes back when the channel closes
				}
				if err := b.handle(session, delivery, out); err != nil {
					end(err)
				}
			}
		}()
	}

	var why error
	select {
	case <-session.Done():
		why = context.Cause(session)
	case reason := <-lost:
		why = orClosed(reason)
	case reason := <-closed:
		why = orClosed(reason)
	}
	end(why)
	b.taking.Store(false)
	_ = in.Cancel(consumer, false) // no new messages; the deliveries end once those in hand are done
	hands.Wait()

	return why
}

func orClosed(reason *amqp.Error) error {
	if reason == nil {
		return amqp.ErrClosed
	}

	return reason
}

// handle sends one message and acknowledges it only when it is safe elsewhere: at ArabyBot or in the failed queue.
func (b *bridge) handle(ctx context.Context, d amqp.Delivery, out *publisher) error {
	m, err := parse(d.Body, d.MessageId, b.from)
	if err != nil {
		b.log.Printf("put aside: %v", err)

		return b.putAside(d, out, "BAD_MESSAGE", err)
	}

	answer, fate, err := b.sender.send(ctx, m)
	switch fate {
	case sent:
		b.log.Printf("%s to %s: message %d %s%s", kind(m), masked(m.To), answer.ID, answer.Status, note(answer))
		out.reply(d, map[string]any{"success": true, "id": answer.ID, "status": answer.Status, "duplicate": answer.Duplicate})

		return d.Ack(false)
	case failed:
		code := arabybot.Code(err)
		if code == "" {
			code = "NO_ANSWER"
		}
		b.log.Printf("put aside: %s to %s: %v", kind(m), masked(m.To), err)

		return b.putAside(d, out, code, err)
	case account:
		return fmt.Errorf("%w: %v", errAccount, err)
	default: // it stays unacknowledged and goes back to the queue
		return nil
	}
}

func (b *bridge) putAside(d amqp.Delivery, out *publisher, code string, why error) error {
	if err := out.putAside(d, b.queue, code, why); err != nil {
		return fmt.Errorf("the failed queue did not take the message: %w", err)
	}
	out.reply(d, map[string]any{"success": false, "error_code": code, "message": why.Error()})

	return d.Ack(false)
}

func kind(m *message) string {
	if m.Text != "" {
		return "text"
	}

	return "template " + m.Template
}

func note(answer *arabybot.Sent) string {
	switch {
	case answer.Duplicate:
		return " (its reference was sent before, so nothing new went out)"
	case answer.Uncertain:
		return " (WhatsApp stopped answering after the message left; its status will tell)"
	}

	return ""
}

// publisher writes to the failed queue and answers those who asked for an answer.
type publisher struct {
	channel *amqp.Channel
	queue   string
}

func newPublisher(connection *amqp.Connection, queue string) (*publisher, error) {
	// Asking first leaves the settings of a queue that is already there alone. A no closes the channel.
	probe, err := connection.Channel()
	if err != nil {
		return nil, err
	}
	_, err = probe.QueueDeclarePassive(queue, true, false, false, false, nil)
	_ = probe.Close()
	var answer *amqp.Error
	missing := errors.As(err, &answer) && answer.Code == amqp.NotFound
	if err != nil && !missing {
		return nil, err
	}

	channel, err := connection.Channel()
	if err != nil {
		return nil, err
	}
	if missing {
		if _, err := channel.QueueDeclare(queue, true, false, false, false, nil); err != nil {
			return nil, err
		}
	}

	return &publisher{channel: channel, queue: queue}, channel.Confirm(false)
}

// putAside copies a message to the failed queue, with the reason in its headers, and waits until RabbitMQ has it.
func (p *publisher) putAside(d amqp.Delivery, from, code string, why error) error {
	headers := amqp.Table{}
	for name, value := range d.Headers {
		headers[name] = value
	}
	headers["x-whatsapp-error"] = code
	headers["x-whatsapp-reason"] = why.Error()
	headers["x-whatsapp-queue"] = from
	copied := amqp.Publishing{
		Headers: headers, ContentType: d.ContentType, ContentEncoding: d.ContentEncoding, DeliveryMode: amqp.Persistent,
		CorrelationId: d.CorrelationId, MessageId: d.MessageId, Type: d.Type, AppId: d.AppId, Timestamp: time.Now(), Body: d.Body,
	}
	limit, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	receipt, err := p.channel.PublishWithDeferredConfirmWithContext(limit, "", p.queue, false, false, copied)
	if err != nil {
		return err
	}
	taken, err := receipt.WaitContext(limit)
	if err == nil && !taken {
		err = errors.New("RabbitMQ refused it")
	}

	return err
}

// reply answers the queue a publisher named in reply_to. Nobody may be waiting any more, so it is not an error when
// the answer finds no queue.
func (p *publisher) reply(d amqp.Delivery, answer map[string]any) {
	if d.ReplyTo == "" {
		return
	}
	body, err := json.Marshal(answer)
	if err != nil {
		return
	}
	_ = p.channel.PublishWithContext(context.Background(), "", d.ReplyTo, false, false, amqp.Publishing{
		ContentType: "application/json", CorrelationId: d.CorrelationId, Timestamp: time.Now(), Body: body,
	})
}
