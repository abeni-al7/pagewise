package store

import (
	"context"
	"sync"
	"time"
)

// Memory is the store for local runs and tests.
type Memory struct {
	mu   sync.Mutex
	rows map[string]Scenario
}

func NewMemory() *Memory { return &Memory{rows: map[string]Scenario{}} }

func (m *Memory) Put(_ context.Context, s Scenario) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.rows[s.ID] = s
	return nil
}

func (m *Memory) Get(_ context.Context, id string, now time.Time) (Scenario, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	s, ok := m.rows[id]
	if !ok || !now.Before(s.ExpiresAt) {
		return Scenario{}, ErrNotFound
	}
	return s, nil
}

func (m *Memory) Delete(_ context.Context, id string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if _, ok := m.rows[id]; !ok {
		return ErrNotFound
	}
	delete(m.rows, id)
	return nil
}

func (m *Memory) DeleteExpired(_ context.Context, now time.Time) (int64, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	var n int64
	for id, s := range m.rows {
		if !now.Before(s.ExpiresAt) {
			delete(m.rows, id)
			n++
		}
	}
	return n, nil
}
