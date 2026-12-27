package plugin

import (
	"context"
	"sync"
	"time"
)

const (
	tryAgain = 10 * time.Minute    // how long to leave a registry or a site alone after it did not answer
	tooOld   = 14 * 24 * time.Hour // how long an answer may stand in for one that does not come any more
	unused   = 48 * time.Hour      // how long to remember what nobody asks for
)

// memory keeps answers, so that a dashboard that refreshes every minute does not ask a registry every minute. Whatever is
// asked for the first time is looked up behind the scenes: a question that cannot wait leaves without it and finds it
// next time.
type memory[T any] struct {
	life context.Context //nolint:containedctx // ends with the data source, not with one question
	keep time.Duration

	mu   sync.Mutex
	held map[string]*entry[T]
}

type entry[T any] struct {
	value  T
	at     time.Time // when value was received; zero while there is none
	tried  time.Time
	wanted time.Time
	doing  chan struct{} // closed when the lookup that is under way has ended
}

func newMemory[T any](life context.Context, keep time.Duration) *memory[T] {
	return &memory[T]{life: life, keep: keep, held: map[string]*entry[T]{}}
}

// get gives the answer and its age. The time is zero when there is none, and waiting says that it is still under way.
func (m *memory[T]) get(ctx context.Context, key string, look func(context.Context) (value T, usable bool)) (value T, at time.Time, waiting bool) {
	m.mu.Lock()
	now := time.Now()
	one := m.held[key]
	if one == nil {
		m.forget(now)
		one = &entry[T]{}
		m.held[key] = one
	}
	one.wanted = now
	if fresh := now.Sub(one.at) < m.keep; !fresh && now.Sub(one.tried) > tryAgain && one.doing == nil {
		one.doing = make(chan struct{})
		go m.fetch(one, look)
	}
	doing := one.doing
	m.mu.Unlock()

	if doing != nil {
		select {
		case <-doing:
		case <-ctx.Done():
			waiting = true
		}
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	if one.at.IsZero() || time.Since(one.at) > max(tooOld, m.keep) {
		var none T
		return none, time.Time{}, waiting
	}
	return one.value, one.at, false
}

func (m *memory[T]) fetch(one *entry[T], look func(context.Context) (T, bool)) {
	value, usable := look(m.life)
	m.mu.Lock()
	defer m.mu.Unlock()
	one.tried = time.Now()
	if usable {
		one.value, one.at = value, one.tried
	}
	close(one.doing)
	one.doing = nil
}

func (m *memory[T]) forget(now time.Time) {
	for key, one := range m.held {
		if one.doing == nil && now.Sub(one.wanted) > unused {
			delete(m.held, key)
		}
	}
}
