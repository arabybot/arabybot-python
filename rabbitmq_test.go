package main

import (
	"context"
	"encoding/json"
	"io"
	"log"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	amqp "github.com/rabbitmq/amqp091-go"
)

// These tests need a RabbitMQ of their own: RABBITMQ_TEST_URL=amqp://guest:guest@localhost/ go test ./...

var brief = []time.Duration{10 * time.Millisecond, 10 * time.Millisecond, 10 * time.Millisecond}

type broker struct {
	*testing.T
	url     string
	channel *amqp.Channel
	queue   string
}

func rabbit(t *testing.T, kind string) *broker {
	t.Helper()
	url := os.Getenv("RABBITMQ_TEST_URL")
	if url == "" {
		t.Skip("RABBITMQ_TEST_URL is not set")
	}
	connection, err := amqp.Dial(url)
	must(t, err)
	t.Cleanup(func() { _ = connection.Close() })
	channel, err := connection.Channel()
	must(t, err)
	b := &broker{T: t, url: url, channel: channel, queue: "test." + strings.ReplaceAll(t.Name(), "/", ".")}
	_, _ = channel.QueueDelete(b.queue, false, false, false)
	_, _ = channel.QueueDelete(b.queue+".failed", false, false, false)
	_, err = channel.QueueDeclare(b.queue, true, false, false, false, amqp.Table{"x-queue-type": kind})
	must(t, err)

	return b
}

func must(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatal(err)
	}
}

func (b *broker) publish(m amqp.Publishing) {
	b.Helper()
	m.DeliveryMode = amqp.Persistent
	must(b.T, b.channel.PublishWithContext(context.Background(), "", b.queue, true, false, m))
}

func (b *broker) say(bodies ...string) {
	b.Helper()
	for _, body := range bodies {
		b.publish(amqp.Publishing{ContentType: "application/json", Body: []byte(body)})
	}
}

func (b *broker) length(queue string) int {
	b.Helper()
	state, err := b.channel.QueueDeclarePassive(queue, true, false, false, false, nil)
	must(b.T, err)

	return state.Messages
}

func (b *broker) until(what string, happened func() bool) {
	b.Helper()
	for end := time.Now().Add(20 * time.Second); time.Now().Before(end); time.Sleep(50 * time.Millisecond) {
		if happened() {
			return
		}
	}
	b.Fatalf("this never happened: %s", what)
}

// start runs a bridge and returns the function that ends it.
func (b *broker) start(stub *api, waits []time.Duration) (*bridge, func() error) {
	out := &bridge{
		url: b.url, queue: b.queue, failedQueue: b.queue + ".failed", workers: 4,
		sender: &sender{client: stub.client(), waits: waits},
		log:    log.New(io.Discard, "", 0), reconnect: 50 * time.Millisecond, recheck: 50 * time.Millisecond,
	}
	if testing.Verbose() {
		out.log = log.New(os.Stderr, "  ", 0)
	}
	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan error, 1)
	go func() { done <- out.run(ctx) }()
	stop := func() error {
		cancel()
		select {
		case err := <-done:
			done <- err

			return err
		case <-time.After(10 * time.Second):
			b.Fatal("it does not end")

			return nil
		}
	}
	b.Cleanup(func() { _ = stop() })

	return out, stop
}

func TestQueues(t *testing.T) {
	for _, kind := range []string{"classic", "quorum"} {
		t.Run(kind, func(t *testing.T) {
			b := rabbit(t, kind)
			stub := newAPI()
			b.say(
				`{"to":"201001234567","template":"order_shipped","language":"en","variables":["Sara","1042"],"reference":"order-1042"}`,
				`{"to":"201001234567","text":"on its way"}`,
				`{"to":"201001234567","template":"busy","reference":"b"}`,
				`{"to":"201001234567","template":"unknown","reference":"u"}`,
				`not json`,
			)
			out, stop := b.start(stub, brief)
			b.until("it takes messages", out.taking.Load)
			b.until("three are sent and two put aside", func() bool {
				return b.length(b.queue+".failed") == 2 && b.length(b.queue) == 0 && stub.count("busy") == 3
			})
			must(t, stop())
			if n := b.length(b.queue); n != 0 {
				t.Errorf("%d messages came back", n)
			}

			reasons := map[string]string{}
			for range 2 {
				d, ok, err := b.channel.Get(b.queue+".failed", true)
				must(t, err)
				if !ok {
					t.Fatal("the failed queue is empty")
				}
				reasons[string(d.Body)], _ = d.Headers["x-whatsapp-error"].(string)
				if d.Headers["x-whatsapp-queue"] != b.queue || d.Headers["x-whatsapp-reason"] == "" || d.DeliveryMode != amqp.Persistent {
					t.Errorf("headers: %v", d.Headers)
				}
			}
			if reasons[`not json`] != "BAD_MESSAGE" || reasons[`{"to":"201001234567","template":"unknown","reference":"u"}`] != "TEMPLATE_NOT_FOUND" {
				t.Errorf("reasons: %v", reasons)
			}
		})
	}
}

func TestReplyAndMessageID(t *testing.T) {
	b := rabbit(t, "quorum")
	stub := newAPI()
	answers, err := b.channel.QueueDeclare("", false, true, true, false, nil)
	must(t, err)
	for _, body := range []string{`{"to":"201001234567","template":"ok"}`, `{"to":"201001234567","template":"ok"}`, `{"to":"201001234567","template":"unknown"}`} {
		b.publish(amqp.Publishing{MessageId: "twice", CorrelationId: "c", ReplyTo: answers.Name, Body: []byte(body)})
	}
	b.start(stub, brief)
	b.until("three answers", func() bool {
		state, err := b.channel.QueueDeclarePassive(answers.Name, false, true, true, false, nil)

		return err == nil && state.Messages == 3
	})
	seen := map[string]int{}
	for range 3 {
		d, _, err := b.channel.Get(answers.Name, true)
		must(t, err)
		said := map[string]any{}
		must(t, json.Unmarshal(d.Body, &said))
		switch {
		case d.CorrelationId != "c":
			t.Errorf("correlation id %q", d.CorrelationId)
		case said["duplicate"] == true:
			seen["duplicate"]++
		case said["success"] == true:
			seen["sent"]++
		case said["error_code"] == "TEMPLATE_NOT_FOUND":
			seen["refused"]++
		}
	}
	if seen["sent"] != 1 || seen["duplicate"] != 1 || seen["refused"] != 1 {
		t.Errorf("answers: %v", seen)
	}
}

func TestARefusedKeyLosesNothing(t *testing.T) {
	b := rabbit(t, "quorum")
	stub := newAPI()
	stub.keyOK = false
	for range 30 {
		b.say(`{"to":"201001234567","template":"ok"}`)
	}
	out, stop := b.start(stub, brief)
	b.until("it stops taking and everything is back", func() bool { return !out.taking.Load() && b.length(b.queue) == 30 })
	time.Sleep(time.Second)
	if n := b.length(b.queue); n != 30 {
		t.Fatalf("%d of 30 are left", n)
	}
	stub.mu.Lock()
	stub.keyOK = true
	stub.mu.Unlock()
	b.until("all are sent once the key works", func() bool { return stub.count("ok") == 30 && b.length(b.queue) == 0 })
	must(t, stop())
	if n := b.length(b.queue + ".failed"); n != 0 {
		t.Errorf("%d were put aside", n)
	}
}

func TestEndingDuringAWait(t *testing.T) {
	b := rabbit(t, "classic")
	stub := newAPI()
	stub.busyFor = 1 << 30
	b.say(`{"to":"201001234567","template":"busy","reference":"b"}`)
	_, stop := b.start(stub, []time.Duration{time.Hour})
	b.until("it was tried", func() bool { return stub.count("busy") > 0 })
	must(t, stop())
	b.until("the message is back", func() bool { return b.length(b.queue) == 1 })
}

func TestAMissingQueueIsSaid(t *testing.T) {
	b := rabbit(t, "classic")
	_, err := b.channel.QueueDelete(b.queue, false, false, false)
	must(t, err)
	b.start(newAPI(), brief) // it ends by itself, and its cleanup must not hang on that
	other := &bridge{url: b.url, queue: b.queue, failedQueue: b.queue + ".failed", workers: 1, sender: &sender{client: newAPI().client()}, log: log.New(io.Discard, "", 0), reconnect: time.Millisecond}
	if err := other.run(context.Background()); err == nil || !strings.Contains(err.Error(), "create the queue first") {
		t.Errorf("it said %v", err)
	}
}

func TestItComesBackAfterALostConnection(t *testing.T) {
	b := rabbit(t, "quorum")
	stub := newAPI()
	out, _ := b.start(stub, brief)
	b.until("it takes messages", out.taking.Load)

	manage := os.Getenv("RABBITMQ_TEST_MANAGEMENT")
	if manage == "" {
		t.Skip("RABBITMQ_TEST_MANAGEMENT is not set")
	}
	var list []struct {
		Name string `json:"name"`
		User struct {
			Name string `json:"connection_name"`
		} `json:"client_properties"`
	}
	b.until("the connection is closed from outside", func() bool {
		answer, err := http.Get(manage + "/api/connections")
		if err != nil {
			return false
		}
		defer answer.Body.Close()
		if json.NewDecoder(answer.Body).Decode(&list) != nil {
			return false
		}
		closed := false
		for _, one := range list {
			if one.User.Name == consumer {
				request, _ := http.NewRequest(http.MethodDelete, manage+"/api/connections/"+strings.ReplaceAll(strings.ReplaceAll(one.Name, " ", "%20"), ">", "%3E"), nil)
				if done, err := http.DefaultClient.Do(request); err == nil {
					done.Body.Close()
					closed = done.StatusCode == http.StatusNoContent
				}
			}
		}

		return closed
	})
	b.until("it noticed", func() bool { return !out.taking.Load() })
	b.say(`{"to":"201001234567","template":"ok"}`)
	b.until("the next message is sent on a new connection", func() bool { return stub.count("ok") == 1 && b.length(b.queue) == 0 })
}

func TestHealth(t *testing.T) {
	b := &bridge{}
	for _, taking := range []bool{false, true} {
		b.taking.Store(taking)
		seen := httptest.NewRecorder()
		b.health().ServeHTTP(seen, httptest.NewRequest(http.MethodGet, "/", nil))
		if (seen.Code == http.StatusOK) != taking {
			t.Errorf("taking %v: %d", taking, seen.Code)
		}
	}
}
