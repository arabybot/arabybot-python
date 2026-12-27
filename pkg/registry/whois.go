package registry

import (
	"context"
	"io"
	"net"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// Spain's registry answers only to computers that were registered with it.
var closed = map[string]bool{"es": true}

// These registries write 05-06-2027 for the fifth of June.
var dayFirst = map[string]bool{"il": true, "hk": true, "bd": true, "im": true}

var (
	whoisLine = regexp.MustCompile(`(?im)^whois:[ \t]*([a-z0-9.-]+\.[a-z0-9-]+)[ \t]*\r?$`)
	twoParts  = regexp.MustCompile(`^(?:com|net|org|edu|gov|gob|mil|ac|co|or|ne|go|info|name|biz|web|sch|k12|nom|firm|gen|ltd|plc|me|ind|press)$`)
	notThere  = regexp.MustCompile(`(?im)^\W*(?:no match|not found|no entries found|no data found|no object found|domain not found|no information available|object does not exist|nothing found|the queried object does not exist)|\bis (?:free|available)\b|status:\s*(?:free|available)\b|no (?:entries|data|object)s? found`)
	statuses  = regexp.MustCompile(`(?im)^\s*(?:domain )?status:\s*(.+)$`)
	camel     = regexp.MustCompile(`([a-z])([A-Z])`)
	link      = regexp.MustCompile(`https?:.*`)
	japan     = regexp.MustCompile(`(?m)^\W*\[(?:State|状態)\].*\((\d{4}/\d{2}/\d{2})\)`)
)

const (
	endWords       = `registry expiry date|registrar registration expiration date|expiry date|expiration date|expiration time|expire[ -]date|expires on|expires at|expires|expire|exp(?:iry)? date|expiry|paid-till|renewal date|valid until|validity|record expires on|domain expires|date d.expiration|data de expiração|domain expiration date|registered until|有効期限`
	registrarWords = `registrar name|registrar organization|registrar|sponsoring registrar|current registrar`
)

// "Registrar: X", "Expires on......: X", "[Registrar] X". The words must be the whole name of the line, because
// "Registrar WHOIS Server" is another one. Some registries write no colon at all before the date.
var (
	endLine       = regexp.MustCompile(`(?im)^[ \t%#*\[]*(?:` + endWords + `)[ \t.]*[:\]][ \t]*([^\s:].*)$`)
	endLineBare   = regexp.MustCompile(`(?im)^[ \t%#*\[]*(?:` + endWords + `)[ \t]+(\d.*)$`)
	registrarLine = regexp.MustCompile(`(?im)^[ \t%#*\[]*(?:` + registrarWords + `)[ \t.]*[:\]][ \t]*([^\s:].*)$`)
)

// old asks over WHOIS. IANA knows which server answers for an ending; the answer is text for people.
func (c *Client) old(ctx context.Context, parts []string) Answer {
	ending := parts[len(parts)-1]
	if closed[ending] {
		return Answer{State: NoDate}
	}
	c.mu.Lock()
	server, known := c.whois[ending]
	c.mu.Unlock()
	if !known {
		said, err := c.Talk(ctx, "whois.iana.org", ending)
		if err != nil {
			return Answer{State: Silent, Source: "WHOIS"}
		}
		if found := whoisLine.FindStringSubmatch(said); found != nil {
			server = strings.ToLower(found[1])
		}
		c.mu.Lock()
		c.whois[ending] = server
		c.mu.Unlock()
	}
	if server == "" {
		return Answer{State: NoDate}
	}
	// com.eg, co.il: two short last parts are the ending together.
	take := 2
	if len(parts) > 2 && twoParts.MatchString(parts[len(parts)-2]) {
		take = 3
	}
	name := strings.Join(parts[len(parts)-take:], ".")
	leave, ok := c.enter(ctx, server)
	if !ok {
		return Answer{State: Silent, Source: "WHOIS"}
	}
	defer leave()
	said, err := c.Talk(ctx, server, name)
	if err != nil || strings.TrimSpace(said) == "" {
		return Answer{State: Silent, Source: "WHOIS"}
	}
	answer := ReadWHOIS(said, ending)
	answer.Name = name
	return answer
}

// ReadWHOIS understands a WHOIS answer; the ending tells how its registry writes a date.
func ReadWHOIS(said, ending string) Answer {
	said = strings.ReplaceAll(said, "\r", "")
	if notThere.MatchString(said) {
		return Answer{State: Free, Source: "WHOIS"}
	}
	when := first(endLine, said)
	if when == "" {
		when = first(endLineBare, said)
	}
	if when == "" {
		when = first(japan, said) // Japan puts the date of a company's domain behind its state
	}
	ends := Day(when, dayFirst[ending])
	var states []string
	for _, one := range statuses.FindAllStringSubmatch(said, -1) {
		states = append(states, strings.ToLower(strings.TrimSpace(link.ReplaceAllString(camel.ReplaceAllString(one[1], "$1 $2"), ""))))
	}
	return Answer{State: judge(states, ends), Ends: ends, Registrar: short(first(registrarLine, said)), Source: "WHOIS"}
}

func first(line *regexp.Regexp, said string) string {
	if found := line.FindStringSubmatch(said); found != nil {
		return strings.TrimSpace(found[1])
	}
	return ""
}

var (
	yearFirst  = regexp.MustCompile(`^(\d{4})[-./ ]?(\d{2})[-./ ]?(\d{2})(?:\D|$)`)
	yearName   = regexp.MustCompile(`^(\d{4})-([A-Za-z]{3})[A-Za-z]*-(\d{1,2})(?:\D|$)`)
	nameSecond = regexp.MustCompile(`^(\d{1,2})[-. /]([A-Za-z]{3})[A-Za-z]*[-. /,]+(\d{4})`)
	nameFirst  = regexp.MustCompile(`^(?:[A-Za-z]{3},? )?([A-Za-z]{3})[A-Za-z]* +(\d{1,2})\b.*?\b(20\d{2})`)
	dotted     = regexp.MustCompile(`^(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})`)
	dashed     = regexp.MustCompile(`^(\d{1,2})[-/](\d{1,2})[-/](\d{4})`)
	months     = []string{"jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"}
)

// Day reads 2027-03-01, 2027.03.01, 2027/03/01, 20270301, 2027-Mar-01, 1-Mar-2027, Mar 1 2027, 01.03.2027 and
// 01/03/2027. A day and a month that could be either way round are left out, unless the day is known to come first.
func Day(text string, dayComesFirst bool) time.Time {
	text = strings.TrimSpace(text)
	if m := yearFirst.FindStringSubmatch(text); m != nil {
		return date(m[1], number(m[2]), m[3])
	}
	if m := yearName.FindStringSubmatch(text); m != nil {
		return date(m[1], month(m[2]), m[3])
	}
	if m := nameSecond.FindStringSubmatch(text); m != nil {
		return date(m[3], month(m[2]), m[1])
	}
	if m := nameFirst.FindStringSubmatch(text); m != nil {
		return date(m[3], month(m[1]), m[2])
	}
	if m := dotted.FindStringSubmatch(text); m != nil {
		return date(m[3], number(m[2]), m[1])
	}
	if m := dashed.FindStringSubmatch(text); m != nil && (dayComesFirst || number(m[1]) > 12 || m[1] == m[2]) {
		return date(m[3], number(m[2]), m[1])
	}
	return time.Time{}
}

func number(text string) int {
	value, _ := strconv.Atoi(text)
	return value
}

func month(name string) int {
	for at, one := range months {
		if one == strings.ToLower(name) {
			return at + 1
		}
	}
	return 0
}

func date(yearText string, monthNumber int, dayText string) time.Time {
	year, day := number(yearText), number(dayText)
	if monthNumber < 1 || monthNumber > 12 || day < 1 || day > 31 || year < 1990 || year >= 2150 {
		return time.Time{}
	}
	return time.Date(year, time.Month(monthNumber), day, 0, 0, 0, 0, time.UTC)
}

// ask puts one question to a WHOIS server.
func ask(ctx context.Context, server, question string) (string, error) {
	ctx, cancel := context.WithTimeout(ctx, patience)
	defer cancel()
	line, err := (&net.Dialer{}).DialContext(ctx, "tcp", net.JoinHostPort(server, "43"))
	if err != nil {
		return "", err
	}
	defer func() { _ = line.Close() }()
	if limit, ok := ctx.Deadline(); ok {
		_ = line.SetDeadline(limit)
	}
	if _, err := io.WriteString(line, question+"\r\n"); err != nil {
		return "", err
	}
	said, err := io.ReadAll(io.LimitReader(line, maxAnswer))
	if len(said) > 0 {
		return string(said), nil
	}
	return "", err
}
