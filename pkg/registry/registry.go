// Package registry finds out when a domain name ends. It asks the registry of the name's own ending: over RDAP, the
// public service that replaced WHOIS, and over WHOIS for the country endings that have no RDAP.
package registry

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"
)

// State says how a domain is doing.
type State string

const (
	OK         State = "ok"
	Expired    State = "expired"
	Hold       State = "hold"       // the name does not work: its registry or registrar stopped it
	Redemption State = "redemption" // the name was lost, and its last owner can still get it back
	Deleted    State = "deleted"    // the name is about to be free for everybody
	NoDate     State = "nodate"     // registered, but this registry does not publish the date
	Free       State = "free"       // nobody has it
	Silent     State = "silent"     // no usable answer this time
)

// Answer is what a registry says about a domain.
type Answer struct {
	Name      string // the registered part: example.co.uk for shop.example.co.uk
	State     State
	Ends      time.Time // zero when unknown
	Registrar string
	Source    string // RDAP or WHOIS
}

const (
	patience    = 12 * time.Second
	listAddress = "https://data.iana.org/rdap/dns.json"
	listAge     = 24 * time.Hour
	atOnce      = 3 // questions at the same time to one registry, which slow down or refuse who asks too much
	maxAnswer   = 1 << 20
)

// unlisted are registries that answer over RDAP although IANA's list does not have them. As of December 2026.
var unlisted = map[string]string{
	"ac": identityDigital, "ag": identityDigital, "bz": identityDigital, "io": identityDigital, "lc": identityDigital,
	"me": identityDigital, "mn": identityDigital, "pr": identityDigital, "sc": identityDigital, "sh": identityDigital,
	"vc": identityDigital,
	"co": "https://rdap.registry.co/co/",
	"us": "https://rdap.nic.us/",
}

const identityDigital = "https://rdap.identitydigital.services/rdap/"

// Client asks the registries.
type Client struct {
	List  string                                                             // address of IANA's list of RDAP servers
	HTTP  *http.Client                                                       // for RDAP
	Talk  func(ctx context.Context, server, question string) (string, error) // for WHOIS
	InUse func(ctx context.Context, name string) bool                        // whether the DNS knows the name

	mu      sync.Mutex
	servers map[string]string // ending: RDAP address
	loaded  time.Time
	whois   map[string]string // ending: WHOIS server, or nothing
	doors   map[string]chan struct{}
}

// New makes a client that uses the given HTTP client for RDAP.
func New(web *http.Client) *Client {
	return &Client{List: listAddress, HTTP: web, Talk: ask, InUse: delegated, whois: map[string]string{}, doors: map[string]chan struct{}{}}
}

// Look asks about a domain name in its ASCII form, such as example.com or xn--mgbh0fb.xn--wgbh1c.
func (c *Client) Look(ctx context.Context, name string) Answer {
	found := c.look(ctx, strings.ToLower(strings.TrimSuffix(name, ".")))
	// Some registries say "not found" about names that exist. A name with name servers in the DNS belongs to somebody.
	if found.State == Free && c.InUse(ctx, name) {
		found = Answer{State: NoDate, Source: found.Source}
	}
	if found.Name == "" {
		found.Name = name
	}
	return found
}

// Endings loads IANA's list when needed and says how many endings answer over RDAP.
func (c *Client) Endings(ctx context.Context) (int, error) {
	servers, err := c.load(ctx)
	return len(servers), err
}

func (c *Client) look(ctx context.Context, name string) Answer {
	servers, err := c.load(ctx)
	if err != nil {
		return Answer{State: Silent}
	}
	parts := strings.Split(name, ".")
	if len(parts) < 2 {
		return Answer{State: Silent}
	}
	ending := parts[len(parts)-1]
	server, known := servers[ending]
	if !known {
		server, known = unlisted[ending]
	}
	if !known {
		// Every ending has a line in the list or, if it is a country's, perhaps an old WHOIS. Any other does not exist.
		if countryLike.MatchString(ending) {
			return c.old(ctx, parts)
		}
		return Answer{State: Free}
	}
	found := Answer{State: Free, Source: "RDAP"}
	// shop.example.co.uk: first co.uk, which is nobody's domain, then example.co.uk. Some registries answer for co.uk
	// too, without a date, so such an answer is only taken when no longer name has one.
	for take := 2; take <= min(len(parts), 4); take++ {
		part := strings.Join(parts[len(parts)-take:], ".")
		status, body := c.get(ctx, server, server+"domain/"+part)
		switch status {
		case http.StatusOK:
		case http.StatusBadRequest, http.StatusNotFound, http.StatusUnprocessableEntity:
			continue
		default:
			return Answer{State: Silent, Source: "RDAP"}
		}
		answer, ok := readRDAP(body)
		if !ok {
			continue
		}
		found = answer
		found.Name = part
		if !found.Ends.IsZero() {
			break
		}
	}
	return found
}

var countryLike = regexp.MustCompile(`^(?:[a-z]{2}|xn--.+|edu|mil)$`)

func (c *Client) load(ctx context.Context) (map[string]string, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.servers != nil && time.Since(c.loaded) < listAge {
		return c.servers, nil
	}
	fresh, err := c.fetchList(ctx)
	if err != nil {
		if c.servers != nil { // yesterday's list is better than none
			return c.servers, nil
		}
		return nil, err
	}
	c.servers, c.loaded = fresh, time.Now()
	return fresh, nil
}

func (c *Client) fetchList(ctx context.Context) (map[string]string, error) {
	status, body, _, err := c.fetch(ctx, c.List)
	if err != nil {
		return nil, fmt.Errorf("the list of registries at IANA: %w", err)
	}
	if status != http.StatusOK {
		return nil, fmt.Errorf("the list of registries at IANA answered %d", status)
	}
	var list struct {
		Services [][][]string `json:"services"`
	}
	if err := json.Unmarshal(body, &list); err != nil {
		return nil, fmt.Errorf("the list of registries at IANA: %w", err)
	}
	servers := map[string]string{}
	for _, service := range list.Services {
		if len(service) != 2 {
			continue
		}
		for _, address := range service[1] {
			if strings.HasPrefix(address, "https://") || strings.HasPrefix(c.List, "http://127.0.0.1") {
				for _, ending := range service[0] {
					servers[strings.ToLower(ending)] = strings.TrimRight(address, "/") + "/"
				}
				break
			}
		}
	}
	if len(servers) == 0 {
		return nil, fmt.Errorf("the list of registries at IANA is empty")
	}
	return servers, nil
}

// get asks an RDAP server, a few questions at a time, and once more when it says to come back in a few seconds.
func (c *Client) get(ctx context.Context, server, address string) (int, []byte) {
	leave, ok := c.enter(ctx, server)
	if !ok {
		return 0, nil
	}
	defer leave()
	for try := 0; ; try++ {
		status, body, wait, err := c.fetch(ctx, address)
		if err != nil {
			return 0, nil
		}
		if status != http.StatusTooManyRequests || try > 0 || wait > 6*time.Second {
			return status, body
		}
		select {
		case <-ctx.Done():
			return 0, nil
		case <-time.After(max(wait, time.Second)):
		}
	}
}

func (c *Client) fetch(ctx context.Context, address string) (status int, body []byte, wait time.Duration, err error) {
	ctx, cancel := context.WithTimeout(ctx, patience)
	defer cancel()
	request, err := http.NewRequestWithContext(ctx, http.MethodGet, address, nil)
	if err != nil {
		return 0, nil, 0, err
	}
	request.Header.Set("Accept", "application/rdap+json, application/json")
	answer, err := c.HTTP.Do(request)
	if err != nil {
		return 0, nil, 0, err
	}
	defer func() { _ = answer.Body.Close() }()
	body, err = io.ReadAll(io.LimitReader(answer.Body, maxAnswer))
	seconds, _ := strconv.Atoi(answer.Header.Get("Retry-After"))
	return answer.StatusCode, body, time.Duration(seconds) * time.Second, err
}

// enter waits for a place in front of a registry.
func (c *Client) enter(ctx context.Context, server string) (leave func(), ok bool) {
	c.mu.Lock()
	door := c.doors[server]
	if door == nil {
		door = make(chan struct{}, atOnce)
		c.doors[server] = door
	}
	c.mu.Unlock()
	select {
	case door <- struct{}{}:
		return func() { <-door }, true
	case <-ctx.Done():
		return nil, false
	}
}

// readRDAP takes the date, the state and the registrar out of an RDAP answer.
func readRDAP(body []byte) (Answer, bool) {
	var said struct {
		Class  string   `json:"objectClassName"`
		Status []string `json:"status"`
		Events []struct {
			Action string `json:"eventAction"`
			Date   string `json:"eventDate"`
		} `json:"events"`
		Entities []struct {
			Roles []string          `json:"roles"`
			Card  []json.RawMessage `json:"vcardArray"`
		} `json:"entities"`
	}
	if json.Unmarshal(body, &said) != nil || said.Class != "domain" {
		return Answer{}, false
	}
	answer := Answer{Source: "RDAP"}
	for _, event := range said.Events {
		if event.Action == "expiration" {
			answer.Ends = moment(event.Date)
			break
		}
	}
	for _, entity := range said.Entities {
		if has(entity.Roles, "registrar") && len(entity.Card) > 1 {
			answer.Registrar = fullName(entity.Card[1])
			break
		}
	}
	answer.State = judge(said.Status, answer.Ends)
	return answer, true
}

func fullName(card json.RawMessage) string {
	var lines [][]any
	if json.Unmarshal(card, &lines) != nil {
		return ""
	}
	for _, line := range lines {
		if len(line) > 3 && line[0] == "fn" {
			name, _ := line[3].(string)
			return short(name)
		}
	}
	return ""
}

func moment(text string) time.Time {
	for _, form := range []string{time.RFC3339Nano, "2006-01-02T15:04:05", "2006-01-02 15:04:05", "2006-01-02"} {
		if at, err := time.Parse(form, strings.TrimSpace(text)); err == nil {
			return at.UTC()
		}
	}
	return time.Time{}
}

// trouble lists what a registry says about a domain that does not work or is about to be lost. The worst comes first.
var trouble = []struct {
	state State
	words []string
}{
	{Deleted, []string{"pending delete"}},
	{Redemption, []string{"redemption period", "pending restore"}},
	{Hold, []string{"client hold", "server hold"}},
}

func judge(states []string, ends time.Time) State {
	for _, one := range trouble {
		for _, state := range states {
			if has(one.words, strings.ToLower(state)) {
				return one.state
			}
		}
	}
	switch {
	case ends.IsZero():
		return NoDate
	case ends.Before(time.Now()):
		return Expired
	}
	return OK
}

func has(list []string, word string) bool {
	for _, one := range list {
		if one == word {
			return true
		}
	}
	return false
}

func short(text string) string {
	text = strings.TrimSpace(text)
	if letters := []rune(text); len(letters) > 80 {
		return string(letters[:80])
	}
	return text
}

// delegated says whether the name, or the two or three last parts of it, has name servers of its own.
func delegated(ctx context.Context, name string) bool {
	parts := strings.Split(name, ".")
	for take := min(len(parts), 3); take >= 2; take-- {
		if found, err := net.DefaultResolver.LookupNS(ctx, strings.Join(parts[len(parts)-take:], ".")+"."); err == nil && len(found) > 0 {
			return true
		}
	}
	return false
}
