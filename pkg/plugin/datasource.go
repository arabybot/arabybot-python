// Package plugin answers Grafana's questions about domains and certificates.
package plugin

import (
	"context"
	"encoding/json"
	"fmt"
	"math"
	"strings"
	"sync"
	"time"

	"github.com/grafana/grafana-plugin-sdk-go/backend"
	"github.com/grafana/grafana-plugin-sdk-go/backend/httpclient"
	"github.com/grafana/grafana-plugin-sdk-go/backend/instancemgmt"

	"gitlab.com/arabyhost/grafana-domain-expiry/pkg/certificate"
	"gitlab.com/arabyhost/grafana-domain-expiry/pkg/registry"
)

var (
	_ backend.QueryDataHandler      = (*Datasource)(nil)
	_ backend.CheckHealthHandler    = (*Datasource)(nil)
	_ instancemgmt.InstanceDisposer = (*Datasource)(nil)
)

// How long a question from a dashboard may wait. Grafana gives up after 30 seconds.
const waitAtMost = 24 * time.Second

type settings struct {
	Names    string  `json:"names"`      // the list that is used when a query names nobody
	Hours    float64 `json:"cacheHours"` // how long an answer is kept
	Internal bool    `json:"internal"`   // whether certificates of internal addresses may be read
}

// Datasource looks up domains and certificates and remembers the answers.
type Datasource struct {
	settings settings
	registry *registry.Client
	site     func(ctx context.Context, host, port string, internal bool) certificate.Answer
	domains  *memory[registry.Answer]
	sites    *memory[certificate.Answer]
	stop     context.CancelFunc
}

// New starts a data source with the settings its editor saved.
func New(ctx context.Context, saved backend.DataSourceInstanceSettings) (instancemgmt.Instance, error) {
	var own settings
	if len(saved.JSONData) > 0 {
		if err := json.Unmarshal(saved.JSONData, &own); err != nil {
			return nil, fmt.Errorf("the settings of this data source cannot be read: %w", err)
		}
	}
	options, err := saved.HTTPClientOptions(ctx)
	if err != nil {
		return nil, fmt.Errorf("the settings of this data source cannot be read: %w", err)
	}
	web, err := httpclient.New(options)
	if err != nil {
		return nil, fmt.Errorf("no HTTP client: %w", err)
	}
	return start(own, registry.New(web)), nil
}

func start(own settings, asks *registry.Client) *Datasource {
	if own.Hours <= 0 || math.IsNaN(own.Hours) {
		own.Hours = 6
	}
	keep := time.Duration(min(max(own.Hours, 1), 168) * float64(time.Hour))
	life, stop := context.WithCancel(context.Background())
	return &Datasource{settings: own, registry: asks, site: certificate.Look, domains: newMemory[registry.Answer](life, keep), sites: newMemory[certificate.Answer](life, keep), stop: stop}
}

// Dispose ends what is still under way when the settings change.
func (d *Datasource) Dispose() { d.stop() }

type query struct {
	Names  string `json:"names"`
	Check  string `json:"check"`  // domain, certificate or both
	Format string `json:"format"` // table or days
}

// QueryData answers the queries of a panel or of an alert rule.
func (d *Datasource) QueryData(ctx context.Context, request *backend.QueryDataRequest) (*backend.QueryDataResponse, error) {
	ctx, cancel := context.WithTimeout(ctx, waitAtMost)
	defer cancel()
	response := backend.NewQueryDataResponse()
	var mu sync.Mutex
	var group sync.WaitGroup
	for _, one := range request.Queries {
		group.Add(1)
		go func() {
			defer group.Done()
			answer := d.query(ctx, one, forAlert(request))
			mu.Lock()
			defer mu.Unlock()
			response.Responses[one.RefID] = answer
		}()
	}
	group.Wait()
	return response, nil
}

func forAlert(request *backend.QueryDataRequest) bool {
	return request.Headers["FromAlert"] == "true" || request.GetHTTPHeader("FromAlert") == "true"
}

func (d *Datasource) query(ctx context.Context, asked backend.DataQuery, alert bool) backend.DataResponse {
	var q query
	if err := json.Unmarshal(asked.JSON, &q); err != nil {
		return backend.ErrDataResponse(backend.StatusBadRequest, "This query cannot be read.")
	}
	names := split(q.Names)
	if len(names) == 0 {
		names = split(d.settings.Names)
	}
	switch {
	case len(names) == 0:
		return backend.ErrDataResponse(backend.StatusBadRequest, "No names yet. Write domain names in the query, or a list for all queries in the settings of the data source.")
	case len(names) > mostNames:
		return backend.ErrDataResponse(backend.StatusBadRequest, fmt.Sprintf("%d names are too many for one query. Use at most %d.", len(names), mostNames))
	}
	rows := d.rows(ctx, names, q.Check)
	if alert || q.Format == "days" {
		return backend.DataResponse{Frames: daysFrames(rows)}
	}
	return backend.DataResponse{Frames: tableFrames(rows)}
}

// rows asks about all names at the same time and gives the answers in the order of the list.
func (d *Datasource) rows(ctx context.Context, names []name, check string) []row {
	var jobs []func() row
	for _, one := range names {
		if one.ascii == "" {
			jobs = append(jobs, func() row { return row{name: one.shown, check: "", state: "Not a domain name", bad: true} })
			continue
		}
		if check != "certificate" {
			jobs = append(jobs, func() row { return d.domain(ctx, one) })
		}
		if check != "domain" {
			jobs = append(jobs, func() row { return d.certificate(ctx, one) })
		}
	}
	found := make([]row, len(jobs))
	var group sync.WaitGroup
	for at, job := range jobs {
		group.Add(1)
		go func() { defer group.Done(); found[at] = job() }()
	}
	group.Wait()
	// www.example.com and mail.example.com are the same domain, which needs one row only.
	seen, rows := map[string]bool{}, found[:0]
	for _, one := range found {
		if key := one.check + " " + one.name; !seen[key] {
			seen[key] = true
			rows = append(rows, one)
		}
	}
	return rows
}

var domainStates = map[registry.State]string{
	registry.OK: "OK", registry.Expired: "Expired", registry.Hold: "On hold", registry.Redemption: "In redemption",
	registry.Deleted: "Being deleted", registry.NoDate: "Date not public", registry.Free: "Not registered", registry.Silent: noAnswer,
}

func (d *Datasource) domain(ctx context.Context, one name) row {
	answer, at, waiting := d.domains.get(ctx, one.ascii, func(ctx context.Context) (registry.Answer, bool) {
		found := d.registry.Look(ctx, one.ascii)
		return found, found.State != registry.Silent
	})
	if at.IsZero() {
		return row{name: one.shown, check: "Domain", state: missing(waiting)}
	}
	result := row{name: readable(answer.Name), check: "Domain", state: domainStates[answer.State], ends: answer.Ends, by: answer.Registrar, at: at}
	switch answer.State {
	case registry.OK:
		if answer.Ends.Before(time.Now()) { // it ended since the registry was asked
			result.state = domainStates[registry.Expired]
		}
	case registry.Redemption, registry.Deleted, registry.Free:
		result.lost = true
	default:
	}
	return result
}

var siteStates = map[certificate.State]string{
	certificate.OK: "OK", certificate.Expired: "Expired", certificate.WrongName: "For another name", certificate.Untrusted: "Not trusted",
	certificate.Private: "Internal address", certificate.Silent: noAnswer,
}

func (d *Datasource) certificate(ctx context.Context, one name) row {
	shown := one.shown
	if one.port != "443" {
		shown += ":" + one.port
	}
	answer, at, waiting := d.sites.get(ctx, one.ascii+":"+one.port, func(ctx context.Context) (certificate.Answer, bool) {
		found := d.site(ctx, one.ascii, one.port, d.settings.Internal)
		return found, found.State != certificate.Silent
	})
	if at.IsZero() {
		return row{name: shown, check: "Certificate", state: missing(waiting)}
	}
	result := row{name: shown, check: "Certificate", state: siteStates[answer.State], ends: answer.Ends, by: answer.Issuer, at: at}
	if answer.State == certificate.OK && answer.Ends.Before(time.Now()) {
		result.state = siteStates[certificate.Expired]
	}
	return result
}

func missing(waiting bool) string {
	if waiting {
		return stillAsking
	}
	return noAnswer
}

// CheckHealth is behind the button "Save & test".
func (d *Datasource) CheckHealth(ctx context.Context, _ *backend.CheckHealthRequest) (*backend.CheckHealthResult, error) {
	ctx, cancel := context.WithTimeout(ctx, waitAtMost)
	defer cancel()
	endings, err := d.registry.Endings(ctx)
	if err != nil {
		return &backend.CheckHealthResult{Status: backend.HealthStatusError, Message: "Grafana cannot reach the list of domain registries at data.iana.org. It needs outgoing HTTPS."}, nil
	}
	said := []string{fmt.Sprintf("The registries of %d domain endings can be asked.", endings)}
	for _, one := range split(d.settings.Names) {
		if one.ascii == "" {
			return &backend.CheckHealthResult{Status: backend.HealthStatusError, Message: fmt.Sprintf("%q in the list is not a domain name.", one.shown)}, nil
		}
		if len(said) == 1 {
			if first := d.domain(ctx, one); !first.ends.IsZero() {
				said = append(said, fmt.Sprintf("%s ends on %s.", first.name, first.ends.Format("2 January 2006")))
			}
		}
	}
	return &backend.CheckHealthResult{Status: backend.HealthStatusOk, Message: strings.Join(said, " ")}, nil
}
