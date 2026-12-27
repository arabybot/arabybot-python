package plugin

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/grafana/grafana-plugin-sdk-go/backend"
	"github.com/grafana/grafana-plugin-sdk-go/data"

	"gitlab.com/arabyhost/grafana-domain-expiry/pkg/certificate"
	"gitlab.com/arabyhost/grafana-domain-expiry/pkg/registry"
)

func TestSplit(t *testing.T) {
	var got []string
	for _, one := range split("Example.com, https://shop.example.co.uk/page?x=1\n{a.org,b.org} mail.example.org:465 *.wild.net a.org موقع.مصر، localhost 10.0.0.1 example.com:99999 bad_name!.com") {
		got = append(got, one.ascii+":"+one.port+" "+one.shown)
	}
	want := []string{
		"example.com:443 example.com", "shop.example.co.uk:443 shop.example.co.uk", "a.org:443 a.org", "b.org:443 b.org",
		"mail.example.org:465 mail.example.org", "wild.net:443 wild.net", "xn--4gbrim.xn--wgbh1c:443 موقع.مصر", ":443 localhost",
		":443 10.0.0.1", ":443 example.com:99999", ":443 bad_name!.com",
	}
	if strings.Join(got, "\n") != strings.Join(want, "\n") {
		t.Errorf("got\n%s\nwant\n%s", strings.Join(got, "\n"), strings.Join(want, "\n"))
	}
}

func TestMemory(t *testing.T) {
	life, stop := context.WithCancel(context.Background())
	defer stop()
	m := newMemory[int](life, time.Hour)
	var asked atomic.Int32
	slow := func(context.Context) (int, bool) { asked.Add(1); time.Sleep(50 * time.Millisecond); return 7, true }

	hurry, cancel := context.WithTimeout(context.Background(), 5*time.Millisecond)
	defer cancel()
	if _, at, waiting := m.get(hurry, "a", slow); !at.IsZero() || !waiting {
		t.Error("an answer that is under way must be reported as such")
	}
	for range 5 {
		if value, at, _ := m.get(context.Background(), "a", slow); value != 7 || at.IsZero() {
			t.Error("no answer")
		}
	}
	if asked.Load() != 1 {
		t.Errorf("asked %d times", asked.Load())
	}

	// An old answer stands in when a new one does not come.
	quiet := func(context.Context) (int, bool) { asked.Add(1); return 0, false }
	m.held["a"].at, m.held["a"].tried = time.Now().Add(-2*time.Hour), time.Time{}
	if value, at, _ := m.get(context.Background(), "a", quiet); value != 7 || time.Since(at) < time.Hour {
		t.Errorf("value %d of %s", value, at)
	}
	m.held["a"].at, m.held["a"].tried = time.Now().Add(-20*24*time.Hour), time.Time{}
	if _, at, _ := m.get(context.Background(), "a", quiet); !at.IsZero() {
		t.Error("an answer of three weeks ago is too old")
	}
	before := asked.Load()
	_, _, _ = m.get(context.Background(), "a", quiet)
	if asked.Load() != before {
		t.Error("asked again at once after no answer")
	}
	m.held["a"].wanted = time.Now().Add(-3 * 24 * time.Hour)
	_, _, _ = m.get(context.Background(), "b", slow)
	if m.held["a"] != nil {
		t.Error("what nobody asks for must be forgotten")
	}
}

var soon = time.Now().UTC().Add(10*24*time.Hour + time.Hour).Truncate(time.Second)

func newSource(t *testing.T, own settings) *Datasource {
	t.Helper()
	mux := http.NewServeMux()
	server := httptest.NewServer(mux)
	t.Cleanup(server.Close)
	mux.HandleFunc("/dns.json", func(out http.ResponseWriter, _ *http.Request) {
		_, _ = fmt.Fprintf(out, `{"services":[[["com","org"],[%q]]]}`, server.URL)
	})
	mux.HandleFunc("/domain/", func(out http.ResponseWriter, in *http.Request) {
		status, ends := "active", ""
		switch name := strings.TrimPrefix(in.URL.Path, "/domain/"); name {
		case "good.com":
			ends = "2090-01-01T00:00:00Z"
		case "soon.com":
			ends = soon.Format(time.RFC3339)
		case "lost.com":
			ends, status = "2090-01-01T00:00:00Z", "pending delete"
		case "slow.com":
			select {
			case <-in.Context().Done():
			case <-time.After(3 * time.Second):
			}
			return
		case "broken.com":
			out.WriteHeader(http.StatusInternalServerError)
			return
		default:
			out.WriteHeader(http.StatusNotFound)
			return
		}
		_, _ = fmt.Fprintf(out, `{"objectClassName":"domain","status":[%q],"events":[{"eventAction":"expiration","eventDate":%q}]}`, status, ends)
	})
	asks := registry.New(server.Client())
	asks.List = server.URL + "/dns.json"
	asks.InUse = func(context.Context, string) bool { return false }
	d := start(own, asks)
	d.site = func(_ context.Context, host, port string, _ bool) certificate.Answer {
		if host == "broken.com" {
			return certificate.Answer{State: certificate.Silent}
		}
		return certificate.Answer{State: certificate.OK, Ends: soon, Issuer: "Issuer " + port}
	}
	t.Cleanup(d.Dispose)
	return d
}

func ask(t *testing.T, d *Datasource, q query, headers map[string]string) backend.DataResponse {
	t.Helper()
	text, _ := json.Marshal(q)
	answer, err := d.QueryData(context.Background(), &backend.QueryDataRequest{Headers: headers, Queries: []backend.DataQuery{{RefID: "A", JSON: text}}})
	if err != nil {
		t.Fatal(err)
	}
	return answer.Responses["A"]
}

func lines(frame *data.Frame) (all []string) {
	for i := range frame.Rows() {
		var cells []string
		for _, field := range frame.Fields[:6] {
			switch value := field.At(i).(type) {
			case string:
				cells = append(cells, value)
			case *time.Time:
				if value == nil {
					cells = append(cells, "-")
				} else {
					cells = append(cells, value.Format(time.DateOnly))
				}
			case *float64:
				if value == nil {
					cells = append(cells, "-")
				} else {
					cells = append(cells, fmt.Sprint(*value))
				}
			}
		}
		all = append(all, strings.Join(cells, "|"))
	}
	return all
}

func TestTable(t *testing.T) {
	d := newSource(t, settings{})
	answer := ask(t, d, query{Names: "www.soon.com mail.soon.com lost.com nobody.com broken.com nonsense", Check: "both"}, nil)
	if answer.Error != nil || len(answer.Frames) != 1 {
		t.Fatalf("%+v", answer)
	}
	day := soon.Format(time.DateOnly)
	want := []string{
		"soon.com|Domain|" + day + "|10|OK|", "www.soon.com|Certificate|" + day + "|10|OK|Issuer 443", "mail.soon.com|Certificate|" + day + "|10|OK|Issuer 443",
		"lost.com|Domain|2090-01-01|0|Being deleted|", "lost.com|Certificate|" + day + "|10|OK|Issuer 443",
		"nobody.com|Domain|-|0|Not registered|", "nobody.com|Certificate|" + day + "|10|OK|Issuer 443",
		"broken.com|Domain|-|-|No answer|", "broken.com|Certificate|-|-|No answer|", "nonsense||-|-|Not a domain name|",
	}
	if got := lines(answer.Frames[0]); strings.Join(got, "\n") != strings.Join(want, "\n") {
		t.Errorf("got\n%s\nwant\n%s", strings.Join(got, "\n"), strings.Join(want, "\n"))
	}
	if said := answer.Frames[0].Meta.Notices; len(said) != 2 || !strings.Contains(said[1].Text, "broken.com") {
		t.Errorf("%+v", said)
	}
	if _, err := json.Marshal(answer.Frames[0]); err != nil {
		t.Error(err)
	}
}

func TestDaysForAlerts(t *testing.T) {
	d := newSource(t, settings{Names: "good.com soon.com:465"})
	for name, answer := range map[string]backend.DataResponse{
		"by format": ask(t, d, query{Format: "days"}, nil),
		"by header": ask(t, d, query{Format: "table"}, map[string]string{"FromAlert": "true"}),
	} {
		if len(answer.Frames) != 4 {
			t.Fatalf("%s: %d frames", name, len(answer.Frames))
		}
		last := answer.Frames[3]
		if last.Meta.Type != data.FrameTypeNumericMulti || last.Rows() != 1 || last.Fields[0].Labels["name"] != "soon.com:465" || last.Fields[0].Labels["check"] != "certificate" {
			t.Errorf("%s: %+v %v", name, last.Meta, last.Fields[0].Labels)
		}
		if value := last.Fields[0].At(0).(*float64); value == nil || *value != 10 {
			t.Errorf("%s: %v", name, value)
		}
		if shown := last.Fields[0].Config.DisplayNameFromDS; shown != "soon.com:465 (certificate)" {
			t.Errorf("%s: %s", name, shown)
		}
	}
}

func TestOneCheckOnly(t *testing.T) {
	d := newSource(t, settings{})
	for check, want := range map[string]string{"domain": "Domain", "certificate": "Certificate"} {
		answer := ask(t, d, query{Names: "good.com", Check: check}, nil)
		if frame := answer.Frames[0]; frame.Rows() != 1 || frame.Fields[1].At(0) != want {
			t.Errorf("%s: %v", check, lines(frame))
		}
		days := ask(t, d, query{Names: "good.com", Check: check, Format: "days"}, nil)
		if shown := days.Frames[0].Fields[0].Config.DisplayNameFromDS; len(days.Frames) != 1 || shown != "good.com" {
			t.Errorf("%s: %d frames, %s", check, len(days.Frames), shown)
		}
	}
}

func TestStillAsking(t *testing.T) {
	d := newSource(t, settings{})
	ctx, cancel := context.WithTimeout(context.Background(), 100*time.Millisecond)
	defer cancel()
	rows := d.rows(ctx, split("slow.com good.com"), "domain")
	if rows[0].state != stillAsking || rows[1].state != "OK" {
		t.Errorf("%+v", rows)
	}
}

func TestNothingAsked(t *testing.T) {
	d := newSource(t, settings{})
	if answer := ask(t, d, query{}, nil); answer.Error == nil || answer.Status != backend.StatusBadRequest {
		t.Errorf("%+v", answer)
	}
	var many []string
	for i := range mostNames + 1 {
		many = append(many, fmt.Sprintf("n%d.com", i))
	}
	if answer := ask(t, d, query{Names: strings.Join(many, ",")}, nil); answer.Error == nil {
		t.Error("too many names were taken")
	}
}

func TestCheckHealth(t *testing.T) {
	for names, want := range map[string]string{
		"":                  "The registries of 2 domain endings can be asked.",
		"good.com lost.com": "The registries of 2 domain endings can be asked. good.com ends on 1 January 2090.",
		"good.com good":     `"good" in the list is not a domain name.`,
	} {
		result, err := newSource(t, settings{Names: names}).CheckHealth(context.Background(), nil)
		if err != nil || result.Message != want || (result.Status == backend.HealthStatusOk) == strings.HasPrefix(want, `"`) {
			t.Errorf("%q: %+v %v", names, result, err)
		}
	}
	d := newSource(t, settings{})
	d.registry.List += ".gone"
	if result, _ := d.CheckHealth(context.Background(), nil); result.Status != backend.HealthStatusError {
		t.Errorf("%+v", result)
	}
}

func TestSettings(t *testing.T) {
	made, err := New(context.Background(), backend.DataSourceInstanceSettings{JSONData: []byte(`{"names":"a.com","cacheHours":0.1,"internal":true}`)})
	if err != nil {
		t.Fatal(err)
	}
	d := made.(*Datasource)
	defer d.Dispose()
	if d.domains.keep != time.Hour || !d.settings.Internal {
		t.Errorf("%+v", d.settings)
	}
	if _, err := New(context.Background(), backend.DataSourceInstanceSettings{JSONData: []byte(`[`)}); err == nil {
		t.Error("broken settings were taken")
	}
}
