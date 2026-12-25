package main

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"strings"

	arabybot "github.com/arabybot/arabybot-go"
)

// message is the body of one message in the queue: the same fields as ArabyBot's send API.
type message struct {
	To        string          `json:"to"`
	Template  string          `json:"template"`
	Language  string          `json:"language"`
	Variables json.RawMessage `json:"variables"`
	Header    string          `json:"header"`
	Buttons   []string        `json:"buttons"`
	Text      string          `json:"text"`
	From      string          `json:"from"`
	Reference string          `json:"reference"`

	list  []string
	named map[string]string
}

// parse reads a message. The id is the message_id its publisher gave it, which stands in for a missing reference.
func parse(body []byte, id, from string) (*message, error) {
	read := json.NewDecoder(bytes.NewReader(body))
	read.DisallowUnknownFields()
	m := &message{}
	if err := read.Decode(m); err != nil {
		return nil, fmt.Errorf("the body is not a message: %w", err)
	}
	if _, err := read.Token(); !errors.Is(err, io.EOF) {
		return nil, errors.New("the body is not a message: there is more after it")
	}

	m.To = strings.TrimPrefix(strings.TrimSpace(m.To), "+")
	switch {
	case m.To == "":
		return nil, errors.New(`"to" is missing: the phone with its country code`)
	case m.Template == "" && m.Text == "":
		return nil, errors.New(`"template" or "text" is missing`)
	case m.Template != "" && m.Text != "":
		return nil, errors.New(`"template" and "text" cannot stand together`)
	}
	if err := m.readVariables(); err != nil {
		return nil, err
	}
	if m.From == "" {
		m.From = from
	}
	if m.Reference == "" {
		m.Reference = id
	}
	if len(m.Reference) > 100 { // the longest the API takes
		sum := sha256.Sum256([]byte(m.Reference))
		m.Reference = hex.EncodeToString(sum[:])
	}

	return m, nil
}

// readVariables takes a list for {{1}}, {{2}}… or an object for a template whose variables have names.
func (m *message) readVariables() error {
	if len(m.Variables) == 0 || string(m.Variables) == "null" {
		return nil
	}
	if json.Unmarshal(m.Variables, &m.list) == nil || json.Unmarshal(m.Variables, &m.named) == nil {
		return nil
	}

	return errors.New(`"variables" is neither a list of texts nor an object of texts: write numbers in quotation marks`)
}

func (m *message) template() arabybot.Template {
	return arabybot.Template{
		To: m.To, Name: m.Template, Language: m.Language, Variables: m.list, Named: m.named,
		Header: m.Header, Buttons: m.Buttons, From: m.From, Reference: m.Reference,
	}
}

func (m *message) text() arabybot.Text {
	return arabybot.Text{To: m.To, Body: m.Text, From: m.From, Reference: m.Reference}
}

// masked keeps whole phone numbers out of the log.
func masked(phone string) string {
	if len(phone) < 8 {
		return "…"
	}

	return phone[:4] + "…" + phone[len(phone)-3:]
}
