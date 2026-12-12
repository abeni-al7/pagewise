package store

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Schema is created once by the database owner (docs/schema.sql); the API's
// role can read and write rows but cannot create or alter tables.
const Schema = `
create table if not exists pw_scenarios (
	id text primary key,
	doc jsonb not null,
	delete_hash bytea not null,
	created_at timestamptz not null default now(),
	expires_at timestamptz not null
);
create index if not exists pw_scenarios_expires on pw_scenarios (expires_at);`

type Postgres struct{ pool *pgxpool.Pool }

func NewPostgres(ctx context.Context, url string) (*Postgres, error) {
	cfg, err := pgxpool.ParseConfig(url)
	if err != nil {
		return nil, fmt.Errorf("database url: %w", err)
	}
	cfg.MaxConns = 6
	// Neon's pooler runs in transaction mode, where prepared statements cannot
	// follow a connection between transactions.
	cfg.ConnConfig.DefaultQueryExecMode = pgx.QueryExecModeExec
	pool, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		return nil, err
	}
	if err := pool.Ping(ctx); err != nil {
		pool.Close()
		return nil, err
	}
	return &Postgres{pool: pool}, nil
}

func (p *Postgres) Close() { p.pool.Close() }

func (p *Postgres) Put(ctx context.Context, s Scenario) error {
	_, err := p.pool.Exec(ctx,
		`insert into pw_scenarios (id, doc, delete_hash, created_at, expires_at) values ($1, $2, $3, $4, $5)`,
		// As text: pgx sends []byte as bytea, which Postgres refuses for jsonb.
		s.ID, string(s.Doc), s.DeleteHash, s.CreatedAt, s.ExpiresAt)
	return err
}

func (p *Postgres) Get(ctx context.Context, id string, now time.Time) (Scenario, error) {
	s := Scenario{ID: id}
	err := p.pool.QueryRow(ctx,
		`select doc::text, delete_hash, created_at, expires_at from pw_scenarios where id = $1 and expires_at > $2`,
		id, now).Scan(&s.Doc, &s.DeleteHash, &s.CreatedAt, &s.ExpiresAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return Scenario{}, ErrNotFound
	}
	return s, err
}

func (p *Postgres) Delete(ctx context.Context, id string) error {
	tag, err := p.pool.Exec(ctx, `delete from pw_scenarios where id = $1`, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

func (p *Postgres) DeleteExpired(ctx context.Context, now time.Time) (int64, error) {
	tag, err := p.pool.Exec(ctx, `delete from pw_scenarios where expires_at <= $1`, now)
	return tag.RowsAffected(), err
}
