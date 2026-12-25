// Command rabbitmq-whatsapp takes messages from a RabbitMQ queue and sends each one on WhatsApp, through ArabyBot and
// the official WhatsApp Business API.
//
//	RABBITMQ_URL=amqp://user:password@localhost/ ARABYBOT_SEND_KEY=abk_… rabbitmq-whatsapp -queue whatsapp
//
// See https://arabybot.com/integrations/rabbitmq.
package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	arabybot "github.com/arabybot/arabybot-go"
	amqp "github.com/rabbitmq/amqp091-go"
)

var version = "1.0.0"

const about = `Takes messages from a RabbitMQ queue and sends each one on WhatsApp, through ArabyBot.
https://arabybot.com/integrations/rabbitmq

A message is JSON: {"to": "201001234567", "template": "order_shipped", "language": "en", "variables": ["Sara", "1042"], "reference": "order-1042-shipped"}

Environment:
  RABBITMQ_URL       the address of RabbitMQ, such as amqp://user:password@localhost:5672/ or amqps://… (required)
  ARABYBOT_SEND_KEY  the send key from Developer tools in the ArabyBot dashboard (required)
  Each can be a file instead: RABBITMQ_URL_FILE, ARABYBOT_SEND_KEY_FILE.

Flags:`

func main() {
	queue := flag.String("queue", os.Getenv("QUEUE"), "the queue to take messages from; it must exist (or QUEUE in the environment)")
	failedQueue := flag.String("failed-queue", os.Getenv("FAILED_QUEUE"), "the queue for messages that cannot be sent; it is created when it is not there (default <queue>.failed)")
	from := flag.String("from", os.Getenv("FROM"), "the WhatsApp number to send from, when your key can send from more than one and a message does not say")
	workers := flag.Int("workers", 4, "how many messages to send at the same time; 1 keeps the order of the queue")
	health := flag.String("health", "", "an address such as :8080 that answers 200 while messages are taken, and 503 while they are not")
	showVersion := flag.Bool("version", false, "print the version")
	flag.Usage = func() {
		fmt.Fprintln(flag.CommandLine.Output(), about)
		flag.PrintDefaults()
	}
	flag.Parse()
	if *showVersion {
		fmt.Println(version)

		return
	}

	url, err := setting("RABBITMQ_URL")
	exitOn(err)
	key, err := setting("ARABYBOT_SEND_KEY")
	exitOn(err)
	if url == "" || key == "" || *queue == "" || *workers < 1 || flag.NArg() > 0 {
		flag.Usage()
		os.Exit(2)
	}
	if _, err := amqp.ParseURI(url); err != nil {
		// The reason may quote the address, and with it the password.
		exitOn(errors.New("RABBITMQ_URL is not an address such as amqp://user:password@localhost:5672/ (write %40 for an @ in the password)"))
	}
	if *failedQueue == "" {
		*failedQueue = *queue + ".failed"
	}
	if *failedQueue == *queue {
		exitOn(errors.New("the failed queue is the queue itself: its messages would come round for ever"))
	}

	b := &bridge{
		url: url, queue: *queue, failedQueue: *failedQueue, from: strings.TrimPrefix(*from, "+"), workers: *workers,
		sender: &sender{client: arabybot.New(key, arabybot.WithRetries(0)), waits: waits},
		log:    log.Default(), reconnect: time.Second, recheck: time.Minute,
	}
	stop, cancel := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer cancel()

	// A key that is refused now is a mistake in the settings, which is better heard at the start than in the log.
	var refusal *arabybot.Error
	if account, err := b.sender.client.Me(stop); errors.As(err, &refusal) && isAccount(refusal) {
		exitOn(err)
	} else if err == nil {
		log.Printf("the key can send from %d WhatsApp numbers", len(account.Numbers))
	}

	if *health != "" {
		server := &http.Server{Addr: *health, Handler: b.health(), ReadHeaderTimeout: 5 * time.Second}
		go func() { exitOn(server.ListenAndServe()) }()
	}
	exitOn(b.run(stop))
}

func (b *bridge) health() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		if !b.taking.Load() {
			http.Error(w, "not taking messages", http.StatusServiceUnavailable)

			return
		}
		fmt.Fprintln(w, "ok")
	})
}

// setting reads NAME, or the file that NAME_FILE names, as Docker and Kubernetes hand over secrets.
func setting(name string) (string, error) {
	if path := os.Getenv(name + "_FILE"); path != "" {
		text, err := os.ReadFile(path)

		return strings.TrimSpace(string(text)), err
	}

	return strings.TrimSpace(os.Getenv(name)), nil
}

func exitOn(err error) {
	if err != nil {
		fmt.Fprintln(os.Stderr, "rabbitmq-whatsapp:", err)
		os.Exit(1)
	}
}
