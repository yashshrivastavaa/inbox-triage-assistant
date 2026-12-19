'use client';

import { useMemo, useState } from 'react';

export type Route =
  | 'escalate'
  | 'needs_info_or_owner'
  | 'not_customer'
  | 'draft_reply';

export type Priority = 'urgent' | 'high' | 'normal';

export interface TriageRecord {
  id: string;
  case_id: string;
  contact_count: number;
  primary_email_id: string;
  route: Route;
  priority: Priority;
  basis: string;
  reason: string;
  ticket: string | null;
  flags: string[];
  ops_action: string | null;
  redacted_subject: string;
  redacted_body: string;
  draft: string | null;
  draft_source: string | null;
  fallback_reason: string | null;
  draft_facts: unknown | null;
  status: string;
}

export interface TriageData {
  exported_at: string;
  total_emails: number;
  summary_by_route: Record<Route, number>;
  records: TriageRecord[];
}

const ROUTES: Route[] = [
  'escalate',
  'needs_info_or_owner',
  'draft_reply',
  'not_customer',
];

const PRIORITY_ORDER: Record<Priority, number> = {
  urgent: 0,
  high: 1,
  normal: 2,
};

export default function TriageViewer({ data }: { data: TriageData }) {
  const [routeFilter, setRouteFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [search, setSearch] = useState<string>('');
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const r of data.records) {
      if (r.priority === 'urgent') {
        initial[r.id] = true;
      }
    }
    return initial;
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...data.records]
      .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority])
      .filter((r) => {
        if (routeFilter !== 'all' && r.route !== routeFilter) return false;
        if (priorityFilter !== 'all' && r.priority !== priorityFilter) return false;
        if (q) {
          const hay = [
            r.id,
            r.redacted_subject,
            r.reason,
            r.ticket ?? '',
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [data.records, routeFilter, priorityFilter, search]);

  const toggleExpand = (id: string) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <>
      <section className="summary-grid" aria-label="Route summary">
        {ROUTES.map((route) => {
          const active = routeFilter === route;
          return (
            <button
              key={route}
              type="button"
              className="summary-card"
              aria-pressed={active}
              onClick={() => setRouteFilter(active ? 'all' : route)}
            >
              <span className="summary-label">{route}</span>
              <span className="summary-count">{data.summary_by_route[route] ?? 0}</span>
            </button>
          );
        })}
      </section>

      <section className="filters" aria-label="Filters">
        <select
          aria-label="Filter by route"
          value={routeFilter}
          onChange={(e) => setRouteFilter(e.target.value)}
        >
          <option value="all">All routes</option>
          {ROUTES.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by priority"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
        >
          <option value="all">All priorities</option>
          <option value="urgent">urgent</option>
          <option value="high">high</option>
          <option value="normal">normal</option>
        </select>

        <input
          type="search"
          aria-label="Search by id, subject, reason, or ticket"
          placeholder="Search id, subject, reason, ticket..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <button
          type="button"
          className="expand-btn"
          onClick={() => {
            const next: Record<string, boolean> = {};
            for (const r of filtered) next[r.id] = true;
            setExpanded((prev) => ({ ...prev, ...next }));
          }}
        >
          Expand all
        </button>

        <button
          type="button"
          className="expand-btn"
          onClick={() => {
            const next: Record<string, boolean> = {};
            for (const r of filtered) next[r.id] = false;
            setExpanded((prev) => ({ ...prev, ...next }));
          }}
        >
          Collapse all
        </button>

        <span className="shown-count">
          {filtered.length} of {data.total_emails} shown
        </span>
      </section>

      <section className="list" aria-label="Triage items">
        {filtered.map((r) => {
          const isOpen = Boolean(expanded[r.id]);
          return (
            <article key={r.id} className="card">
              <div className="card-header">
                <div className="card-meta">
                  <strong>{r.id}</strong>
                  <span className={`badge priority-${r.priority}`}>{r.priority}</span>
                  <span className={`badge route-${r.route}`}>{r.route}</span>
                  <span>{r.ticket ?? 'no ticket'}</span>
                  <span className="chip">
                    {r.case_id} ({r.contact_count})
                  </span>
                  {r.flags.map((f) => (
                    <span key={f} className="chip">
                      {f}
                    </span>
                  ))}
                  {r.ops_action && <span className="chip">ops: {r.ops_action}</span>}
                </div>

                <button
                  type="button"
                  className="expand-btn"
                  aria-expanded={isOpen}
                  onClick={() => toggleExpand(r.id)}
                >
                  {isOpen ? 'Hide details' : 'Show details'}
                </button>
              </div>

              {isOpen && (
                <div className="card-details">
                  <div>
                    <strong>Reason:</strong> {r.reason}
                  </div>
                  <div>
                    <strong>Rule (basis):</strong> <code>{r.basis}</code>
                  </div>
                  <div>
                    <strong>Redacted subject:</strong> {r.redacted_subject}
                  </div>
                  <div>
                    <strong>Redacted body:</strong> {r.redacted_body}
                  </div>
                  {r.draft ? (
                    <div className="draft-box">
                      <strong>
                        Draft ({r.draft_source}
                        {r.draft_source === 'llm_rejected_fallback' && r.fallback_reason
                          ? ` — ${r.fallback_reason}`
                          : ''}
                        ):
                      </strong>{' '}
                      {r.draft}
                    </div>
                  ) : r.route === 'draft_reply' && r.primary_email_id !== r.id ? (
                    <div className="draft-box">
                      Reply covered by {r.primary_email_id}
                    </div>
                  ) : null}
                </div>
              )}
            </article>
          );
        })}
      </section>
    </>
  );
}
