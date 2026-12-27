package plugin

import (
	"net"
	"strconv"
	"strings"

	"golang.org/x/net/idna"
)

const mostNames = 300

// name is one line of the list: a domain or the address of a site.
type name struct {
	shown string // as a person reads it: موقع.مصر
	ascii string // as computers do: xn--4gbrim.xn--wgbh1c, empty when it is not a name
	port  string
}

// split takes names apart that are separated by commas, blanks or new lines. It also takes whole addresses such as
// https://example.com/page, a port for the certificate such as mail.example.com:465, and the {a,b} of a Grafana variable.
func split(list string) (names []name) {
	seen := map[string]bool{}
	for _, word := range strings.FieldsFunc(list, func(r rune) bool { return strings.ContainsRune(",;،؛{}|\"' \t\r\n", r) }) {
		one := parse(word)
		if key := one.shown + ":" + one.port; !seen[key] {
			seen[key] = true
			names = append(names, one)
		}
	}
	return names
}

func parse(word string) name {
	rest := word
	if _, after, found := strings.Cut(rest, "://"); found {
		rest = after
	}
	rest, _, _ = strings.Cut(rest, "/")
	rest, _, _ = strings.Cut(rest, "?")
	port := "443"
	if host, number, err := net.SplitHostPort(rest); err == nil {
		if value, err := strconv.Atoi(number); err != nil || value < 1 || value > 65535 {
			return name{shown: word, port: port}
		}
		rest, port = host, number
	}
	rest = strings.ToLower(strings.TrimSuffix(strings.TrimPrefix(rest, "*."), "."))
	ascii, err := idna.Lookup.ToASCII(rest)
	if err != nil || !strings.Contains(ascii, ".") || len(ascii) > 253 || net.ParseIP(ascii) != nil {
		return name{shown: word, port: port}
	}
	return name{shown: readable(ascii), ascii: ascii, port: port}
}

func readable(ascii string) string {
	if text, err := idna.Display.ToUnicode(ascii); err == nil {
		return text
	}
	return ascii
}
