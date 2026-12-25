package main

import (
	"os"
	"regexp"
	"testing"

	amqp "github.com/rabbitmq/amqp091-go"
)

// Every message the README shows is one the program takes.
func TestTheMessagesOfTheReadme(t *testing.T) {
	readme, err := os.ReadFile("README.md")
	must(t, err)
	blocks := regexp.MustCompile("(?s)```json\n(.*?)```").FindAllSubmatch(readme, -1)
	if len(blocks) < 3 {
		t.Fatalf("%d messages found", len(blocks))
	}
	for _, block := range blocks {
		if _, err := parse(block[1], "", ""); err != nil {
			t.Errorf("%v\n%s", err, block[1])
		}
	}
}

// The programs in examples/ ran before this test, which looks at what they left in the queue.
func TestThePublishersOfTheExamples(t *testing.T) {
	if os.Getenv("EXAMPLES_RAN") == "" {
		t.Skip("EXAMPLES_RAN is not set")
	}
	connection, err := amqp.Dial(os.Getenv("RABBITMQ_TEST_URL"))
	must(t, err)
	defer connection.Close()
	channel, err := connection.Channel()
	must(t, err)
	for i := range 3 {
		d, ok, err := channel.Get("whatsapp", true)
		must(t, err)
		if !ok {
			t.Fatalf("only %d messages", i)
		}
		m, err := parse(d.Body, d.MessageId, "")
		must(t, err)
		if m.To != "201001234567" || m.Template != "order_shipped" || len(m.list) != 2 || m.Reference != "order-1042-shipped" || d.DeliveryMode != amqp.Persistent {
			t.Errorf("%+v", m)
		}
	}
}
