package plugin

import (
	"fmt"
	"math"
	"strings"
	"time"

	"github.com/grafana/grafana-plugin-sdk-go/data"
)

const (
	noAnswer    = "No answer"
	stillAsking = "Still asking"
)

// row is one answer: a domain, or the certificate of a site.
type row struct {
	name, check, state, by string
	ends                   time.Time // zero when unknown
	at                     time.Time // when the answer came; zero when there is none
	lost                   bool      // the name does not belong to anybody any more, or is about to be lost
	bad                    bool      // not a name
}

// days counts the whole days that are left. A date in the past counts below zero, and a lost name has none left.
func (r row) days(now time.Time) *float64 {
	var left float64
	switch {
	case r.lost:
	case r.ends.IsZero():
		return nil
	default:
		left = math.Floor(r.ends.Sub(now).Hours() / 24)
	}
	return &left
}

// Until version 12 Grafana reads an infinite first step from a data source as zero and paints whatever is below it green,
// the days since a certificate has expired included. So the first step is a number that no date comes near.
const longAgo = -1_000_000

func thresholds() *data.ThresholdsConfig {
	return &data.ThresholdsConfig{Mode: data.ThresholdsModeAbsolute, Steps: []data.Threshold{
		data.NewThreshold(longAgo, "red", ""), data.NewThreshold(14, "orange", ""), data.NewThreshold(30, "green", ""),
	}}
}

var stateColors = data.ValueMapper{
	"OK": {Color: "green"}, "Date not public": {Color: "text"}, "Internal address": {Color: "text"}, noAnswer: {Color: "orange"}, stillAsking: {Color: "blue"},
	"Expired": {Color: "red"}, "On hold": {Color: "red"}, "In redemption": {Color: "red"}, "Being deleted": {Color: "red"}, "Not registered": {Color: "red"},
	"For another name": {Color: "red"}, "Not trusted": {Color: "red"}, "Not a domain name": {Color: "orange"},
}

// a name without a date: neither good nor bad, so it has no color of the thresholds
var notKnown = data.SpecialValueMapper{Match: data.SpecialValueNull, Result: data.ValueMappingResult{Text: "not known", Color: "text"}}

var colored = map[string]any{"cellOptions": map[string]any{"type": "color-text"}}

func tableFrames(rows []row) data.Frames {
	now := time.Now()
	names, checks, states, by := make([]string, len(rows)), make([]string, len(rows)), make([]string, len(rows)), make([]string, len(rows))
	ends, at := make([]*time.Time, len(rows)), make([]*time.Time, len(rows))
	left := make([]*float64, len(rows))
	for i, one := range rows {
		names[i], checks[i], states[i], by[i], left[i] = one.name, one.check, one.state, one.by, one.days(now)
		if !one.ends.IsZero() {
			ends[i] = &one.ends
		}
		if !one.at.IsZero() {
			at[i] = &one.at
		}
	}
	none := uint16(0)
	frame := data.NewFrame("Domains and certificates",
		data.NewField("Name", nil, names),
		data.NewField("Check", nil, checks),
		data.NewField("Ends", nil, ends).SetConfig(&data.FieldConfig{Unit: "time:YYYY-MM-DD"}),
		data.NewField("Days left", nil, left).SetConfig(&data.FieldConfig{Decimals: &none, Thresholds: thresholds(), Custom: colored}),
		data.NewField("State", nil, states).SetConfig(&data.FieldConfig{Mappings: data.ValueMappings{stateColors}, Custom: colored}),
		data.NewField("Registrar or issuer", nil, by),
		data.NewField("Checked", nil, at).SetConfig(&data.FieldConfig{Unit: "dateTimeFromNow"}),
	)
	frame.SetMeta(&data.FrameMeta{PreferredVisualization: data.VisTypeTable, Notices: notices(rows)})
	return data.Frames{frame}
}

// daysFrames gives one number for each name, with labels. Alert rules and Stat panels want it like this.
func daysFrames(rows []row) data.Frames {
	now := time.Now()
	frames := make(data.Frames, 0, len(rows))
	none := uint16(0)
	kinds := map[string]bool{}
	for _, one := range rows {
		kinds[one.check] = true
	}
	for _, one := range rows {
		if one.bad {
			continue
		}
		field := data.NewField("Days left", data.Labels{"name": one.name, "check": strings.ToLower(one.check)}, []*float64{one.days(now)})
		shown := one.name
		if one.check == "Certificate" && len(kinds) > 1 {
			shown += " (certificate)"
		}
		field.SetConfig(&data.FieldConfig{DisplayNameFromDS: shown, Decimals: &none, Thresholds: thresholds(), Mappings: data.ValueMappings{notKnown}})
		frame := data.NewFrame("", field)
		frame.SetMeta(&data.FrameMeta{Type: data.FrameTypeNumericMulti, TypeVersion: data.FrameTypeVersion{0, 1}})
		frames = append(frames, frame)
	}
	if len(frames) > 0 {
		frames[0].Meta.Notices = notices(rows)
	}
	return frames
}

func notices(rows []row) (said []data.Notice) {
	var quiet, asking, wrong []string
	for _, one := range rows {
		switch {
		case one.bad:
			wrong = append(wrong, one.name)
		case one.state == noAnswer:
			quiet = append(quiet, one.name)
		case one.state == stillAsking:
			asking = append(asking, one.name)
		}
	}
	add := func(level data.NoticeSeverity, names []string, text string) {
		if len(names) > 0 {
			said = append(said, data.Notice{Severity: level, Text: fmt.Sprintf(text, some(names))})
		}
	}
	add(data.NoticeSeverityWarning, wrong, "Not a domain name: %s")
	add(data.NoticeSeverityWarning, quiet, "No answer about %s. The next try is in ten minutes.")
	add(data.NoticeSeverityInfo, asking, "Still asking about %s. Refresh in a moment.")
	return said
}

func some(names []string) string {
	if len(names) > 5 {
		return fmt.Sprintf("%s and %d more", strings.Join(names[:5], ", "), len(names)-5)
	}
	return strings.Join(names, ", ")
}
