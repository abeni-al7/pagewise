package api

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"strings"
	"unicode/utf8"
)

// The scenario document the page shares, mirrored from core/src/share.ts. The
// server checks shape and limits and stores the re-encoded struct, so a stored
// document holds only these fields whatever the request carried.

const (
	maxMinutes  = 30 * 1440
	maxMarks    = 50
	maxPolicies = 6
	maxRules    = 8
	maxWindow   = 30 * 1440
	minuteMs    = 60_000
)

var builtIns = map[string]bool{"checkout": true}

type Mark struct {
	ID     string  `json:"id"`
	Label  string  `json:"label"`
	Start  float64 `json:"start"`
	End    float64 `json:"end"`
	Expect string  `json:"expect"`
}

type Rule struct {
	Severity string   `json:"severity"`
	Long     int      `json:"long"`
	Short    int      `json:"short"`
	Hold     int      `json:"hold"`
	Burn     *float64 `json:"burn,omitempty"`
	Ratio    *float64 `json:"ratio,omitempty"`
}

type Policy struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	Rules []Rule `json:"rules"`
}

type History struct {
	Start    float64   `json:"start"`
	Errors   []float64 `json:"errors"`
	Total    []float64 `json:"total"`
	Weighted bool      `json:"weighted"`
}

type Scenario struct {
	V          int      `json:"v"`
	Name       string   `json:"name"`
	SLO        float64  `json:"slo"`
	PeriodDays int      `json:"periodDays"`
	Marks      []Mark   `json:"marks"`
	Policies   []Policy `json:"policies"`
	BuiltIn    string   `json:"builtIn,omitempty"`
	History    *History `json:"history,omitempty"`
}

var errBadScenario = errors.New("bad scenario")

func bad(format string, a ...any) error {
	return fmt.Errorf("%w: %s", errBadScenario, fmt.Sprintf(format, a...))
}

func text(s string, max int) bool {
	return s != "" && utf8.ValidString(s) && utf8.RuneCountInString(s) <= max && !strings.ContainsAny(s, "\x00\r\n")
}

func finite(x float64) bool { return !math.IsNaN(x) && !math.IsInf(x, 0) }

// decodeScenario parses and checks a request body, returning the canonical
// encoding to store.
func decodeScenario(body []byte) ([]byte, error) {
	dec := json.NewDecoder(bytes.NewReader(body))
	dec.DisallowUnknownFields()
	var s Scenario
	if err := dec.Decode(&s); err != nil {
		return nil, bad("not a Pagewise scenario")
	}
	if dec.More() {
		return nil, bad("trailing data after the scenario")
	}
	if err := s.check(); err != nil {
		return nil, err
	}
	return json.Marshal(s)
}

func (s *Scenario) check() error {
	if s.V != 1 {
		return bad("unknown version")
	}
	if !text(s.Name, 120) {
		return bad("the name must be 1 to 120 characters on one line")
	}
	if !(s.SLO > 0.5 && s.SLO < 1) {
		return bad("the SLO target must be between 50%% and 100%%")
	}
	if s.PeriodDays < 1 || s.PeriodDays > 90 {
		return bad("the budget period must be 1 to 90 days")
	}
	if len(s.Marks) > maxMarks {
		return bad("at most %d incidents", maxMarks)
	}
	for _, m := range s.Marks {
		if !text(m.ID, 40) || !text(m.Label, 80) || !finite(m.Start) || !finite(m.End) || m.End <= m.Start {
			return bad("an incident is malformed")
		}
		if m.Expect != "page" && m.Expect != "ticket" && m.Expect != "quiet" {
			return bad("an incident has an unknown expectation")
		}
	}
	if len(s.Policies) == 0 || len(s.Policies) > maxPolicies {
		return bad("a scenario needs 1 to %d policies", maxPolicies)
	}
	for _, p := range s.Policies {
		if err := p.check(); err != nil {
			return err
		}
	}
	if s.BuiltIn != "" {
		if !builtIns[s.BuiltIn] || s.History != nil {
			return bad("unknown built-in history")
		}
		return nil
	}
	return s.History.check()
}

func (p Policy) check() error {
	if !text(p.ID, 40) || !text(p.Name, 60) {
		return bad("a policy is malformed")
	}
	if len(p.Rules) == 0 || len(p.Rules) > maxRules {
		return bad("a policy needs 1 to %d rules", maxRules)
	}
	for _, r := range p.Rules {
		if r.Severity != "page" && r.Severity != "ticket" {
			return bad("severity must be page or ticket")
		}
		if r.Long < 1 || r.Long > maxWindow || r.Short < 0 || r.Short >= r.Long || r.Hold < 0 || r.Hold > maxWindow {
			return bad("a rule's windows are out of range")
		}
		if (r.Burn == nil) == (r.Ratio == nil) {
			return bad("a rule needs either a burn factor or an error ratio")
		}
		if r.Burn != nil && !(*r.Burn > 0 && *r.Burn <= 1000) {
			return bad("the burn factor must be above 0 and at most 1000")
		}
		if r.Ratio != nil && !(*r.Ratio > 0 && *r.Ratio <= 1) {
			return bad("the error ratio must be above 0 and at most 1")
		}
	}
	return nil
}

func (h *History) check() error {
	if h == nil {
		return bad("the scenario has no history")
	}
	if !finite(h.Start) || math.Mod(h.Start, minuteMs) != 0 {
		return bad("the history start must be a whole minute")
	}
	n := len(h.Total)
	if n == 0 || n > maxMinutes || len(h.Errors) != n {
		return bad("a shared history holds 1 minute to 30 days, with matching columns")
	}
	for i := range n {
		e, t := h.Errors[i], h.Total[i]
		if !finite(e) || !finite(t) || e < 0 || t < 0 || e > t {
			return bad("minute %d of the history is malformed", i)
		}
	}
	return nil
}
