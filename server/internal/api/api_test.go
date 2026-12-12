package api

import (
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/abeni-al7/cool-proj/projects/pagewise/server/internal/store"
)

const origin = "https://pagewise.example"

const builtInDoc = `{"v":1,"name":"Checkout API (synthetic)","slo":0.999,"periodDays":30,
"marks":[{"id":"outage","label":"Checkout outage","start":1762266000000,"end":1762266540000,"expect":"page"}],
"policies":[{"id":"workbook","name":"Workbook multiwindow","rules":[{"severity":"page","burn":14.4,"long":60,"short":5,"hold":0}]}],
"builtIn":"checkout"}`

func newTestServer(t *testing.T) (*Server, *time.Time) {
	t.Helper()
	now := time.Date(2026, 12, 12, 12, 0, 0, 0, time.UTC)
	s := New(Config{
		AllowedOrigins: []string{origin},
		TTL:            30 * 24 * time.Hour,
		MaxBodyBytes:   64 << 10,
		SharesPerHour:  3,
		ReadsPerMinute: 100,
		Version:        "test",
	}, store.NewMemory(), slog.New(slog.NewTextHandler(io.Discard, nil)))
	s.now = func() time.Time { return now }
	return s, &now
}

func do(t *testing.T, s *Server, method, path, body string, headers map[string]string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	req.Header.Set("Origin", origin)
	req.Header.Set("Content-Type", "application/json")
	for k, v := range headers {
		if v == "" {
			req.Header.Del(k)
		} else {
			req.Header.Set(k, v)
		}
	}
	rec := httptest.NewRecorder()
	s.Handler().ServeHTTP(rec, req)
	return rec
}

func TestShareReadDelete(t *testing.T) {
	s, now := newTestServer(t)
	rec := do(t, s, "POST", "/api/scenarios", builtInDoc, nil)
	if rec.Code != http.StatusCreated {
		t.Fatalf("create: %d %s", rec.Code, rec.Body)
	}
	if got := rec.Header().Get("Access-Control-Allow-Origin"); got != origin {
		t.Fatalf("CORS origin = %q", got)
	}
	var c created
	_ = json.Unmarshal(rec.Body.Bytes(), &c)
	if !idPattern.MatchString(c.ID) || len(c.DeleteKey) < 40 {
		t.Fatalf("id %q key %q", c.ID, c.DeleteKey)
	}

	rec = do(t, s, "GET", "/api/scenarios/"+c.ID, "", nil)
	var got struct {
		Scenario Scenario `json:"scenario"`
	}
	if rec.Code != http.StatusOK || json.Unmarshal(rec.Body.Bytes(), &got) != nil || got.Scenario.BuiltIn != "checkout" {
		t.Fatalf("get: %d %s", rec.Code, rec.Body)
	}

	if rec := do(t, s, "DELETE", "/api/scenarios/"+c.ID, "", map[string]string{"Authorization": "Bearer AAAA"}); rec.Code != http.StatusForbidden {
		t.Fatalf("wrong key: %d", rec.Code)
	}
	if rec := do(t, s, "DELETE", "/api/scenarios/"+c.ID, "", map[string]string{"Authorization": "Bearer " + c.DeleteKey}); rec.Code != http.StatusNoContent {
		t.Fatalf("delete: %d %s", rec.Code, rec.Body)
	}
	if rec := do(t, s, "GET", "/api/scenarios/"+c.ID, "", nil); rec.Code != http.StatusNotFound {
		t.Fatalf("after delete: %d", rec.Code)
	}

	// Links expire.
	rec = do(t, s, "POST", "/api/scenarios", builtInDoc, nil)
	_ = json.Unmarshal(rec.Body.Bytes(), &c)
	*now = now.Add(31 * 24 * time.Hour)
	if rec := do(t, s, "GET", "/api/scenarios/"+c.ID, "", nil); rec.Code != http.StatusNotFound {
		t.Fatalf("expired: %d", rec.Code)
	}
}

func TestRefusesForeignOriginsAndBadBodies(t *testing.T) {
	s, _ := newTestServer(t)
	// Refused bodies count against the hourly allowance too; give this test room.
	s.shares = NewLimiter(100, time.Hour)
	cases := []struct {
		name    string
		body    string
		headers map[string]string
		want    int
	}{
		{"foreign origin", builtInDoc, map[string]string{"Origin": "https://evil.example"}, http.StatusForbidden},
		{"form post", builtInDoc, map[string]string{"Content-Type": "text/plain"}, http.StatusUnsupportedMediaType},
		{"too large", `{"v":1,"name":"` + strings.Repeat("x", 70<<10) + `"}`, nil, http.StatusRequestEntityTooLarge},
		{"unknown field", strings.Replace(builtInDoc, `"v":1`, `"v":1,"admin":true`, 1), nil, http.StatusBadRequest},
		{"unknown built-in", strings.Replace(builtInDoc, `"checkout"}`, `"__proto__"}`, 1), nil, http.StatusBadRequest},
		{"bad slo", strings.Replace(builtInDoc, `"slo":0.999`, `"slo":1.5`, 1), nil, http.StatusBadRequest},
		{"both burn and ratio", strings.Replace(builtInDoc, `"burn":14.4`, `"burn":14.4,"ratio":0.1`, 1), nil, http.StatusBadRequest},
		{"trailing data", builtInDoc + `{}`, nil, http.StatusBadRequest},
		{"errors above total", `{"v":1,"name":"x","slo":0.99,"periodDays":7,"marks":[],"policies":[{"id":"a","name":"a","rules":[{"severity":"page","ratio":0.1,"long":5,"short":0,"hold":0}]}],"history":{"start":1762041600000,"errors":[5],"total":[1],"weighted":true}}`, nil, http.StatusBadRequest},
	}
	for _, c := range cases {
		if rec := do(t, s, "POST", "/api/scenarios", c.body, c.headers); rec.Code != c.want {
			t.Errorf("%s: got %d want %d: %s", c.name, rec.Code, c.want, rec.Body)
		}
	}
	if rec := do(t, s, "GET", "/api/scenarios/not-an-id", "", nil); rec.Code != http.StatusNotFound {
		t.Errorf("bad id: %d", rec.Code)
	}
}

func TestStoresOnlyKnownFields(t *testing.T) {
	doc, err := decodeScenario([]byte(builtInDoc))
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(doc), "history") {
		t.Fatalf("a built-in scenario stored a history: %s", doc)
	}
	up := `{"v":1,"name":"upload","slo":0.99,"periodDays":7,"marks":[],"policies":[{"id":"a","name":"a","rules":[{"severity":"page","ratio":0.1,"long":5,"short":0,"hold":0}]}],"history":{"start":1762041600000,"errors":[0,2],"total":[10,10],"weighted":true}}`
	if _, err := decodeScenario([]byte(up)); err != nil {
		t.Fatalf("upload: %v", err)
	}
}

func TestRateLimitsSharesPerAddress(t *testing.T) {
	s, _ := newTestServer(t)
	for i := range 3 {
		if rec := do(t, s, "POST", "/api/scenarios", builtInDoc, nil); rec.Code != http.StatusCreated {
			t.Fatalf("share %d: %d", i, rec.Code)
		}
	}
	rec := do(t, s, "POST", "/api/scenarios", builtInDoc, nil)
	if rec.Code != http.StatusTooManyRequests || rec.Header().Get("Retry-After") == "" {
		t.Fatalf("fourth share: %d %q", rec.Code, rec.Header().Get("Retry-After"))
	}
}
