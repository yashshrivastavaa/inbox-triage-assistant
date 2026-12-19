'use client';

import { useState } from 'react';
import { generateDraft, type DraftResult } from '../../src/drafts';
import type { DraftFacts } from '../../src/types';
import type { TriageRecord } from './TriageViewer';

export default function TryItLive({ records }: { records: TriageRecord[] }) {
  const [selectedId, setSelectedId] = useState<string>(records[0]?.id ?? 'm01');
  const [apiKey, setApiKey] = useState<string>('');
  const [activeRecord, setActiveRecord] = useState<TriageRecord | null>(null);
  const [draftResult, setDraftResult] = useState<DraftResult | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  const handleRun = async () => {
    const rec = records.find((r) => r.id === selectedId) ?? null;
    setActiveRecord(rec);
    setDraftResult(null);
    if (!rec || !rec.draft_facts) {
      return;
    }
    setLoading(true);
    try {
      const res = await generateDraft(rec.draft_facts as DraftFacts, {
        apiKey: apiKey.trim() || undefined,
        model: 'claude-haiku-5-5',
        isBrowser: true,
      });
      setDraftResult(res);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="live-panel" aria-label="Try it live">
      <div className="live-header">
        <h2>Try it live</h2>
        <p className="subtitle">
          Pick a sample email and run it through the pipeline. Template mode is the default.
        </p>
      </div>

      <div className="sample-grid" role="group" aria-label="Sample emails">
        {records.map((r) => (
          <button
            key={r.id}
            type="button"
            className="sample-btn"
            aria-pressed={selectedId === r.id}
            onClick={() => setSelectedId(r.id)}
          >
            {r.id}
          </button>
        ))}
      </div>

      <div className="live-controls">
        <div className="key-row">
          <input
            type="password"
            autoComplete="off"
            aria-label="Optional Anthropic API key"
            placeholder="Optional Anthropic API key (sk-ant-...)"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
          />
          <button
            type="button"
            className="expand-btn"
            onClick={() => setApiKey('')}
            disabled={!apiKey}
          >
            Clear key
          </button>
          <button
            type="button"
            className="run-btn"
            onClick={handleRun}
            disabled={loading}
          >
            {loading ? 'Running...' : 'Run triage'}
          </button>
        </div>
        <p className="key-note">
          Optional. Used only in your browser to call Anthropic directly. Never sent to our server, never stored.
        </p>
      </div>

      {activeRecord && (
        <div className="live-result">
          <div className="live-section-label">
            Triage result (computed at build time by the same code)
          </div>
          <ol className="live-steps">
            <li>
              <strong>Redacted subject / body:</strong> {activeRecord.redacted_subject} —{' '}
              {activeRecord.redacted_body}
            </li>
            <li>
              <strong>Ticket match:</strong> {activeRecord.ticket ?? 'none'}
            </li>
            <li>
              <strong>Route &amp; priority:</strong>{' '}
              <span className={`badge route-${activeRecord.route}`}>{activeRecord.route}</span>{' '}
              <span className={`badge priority-${activeRecord.priority}`}>
                {activeRecord.priority}
              </span>
            </li>
            <li>
              <strong>Rule matched (basis):</strong> <code>{activeRecord.basis}</code>
            </li>
          </ol>

          <div className="live-section-label">Draft (generated live in your browser)</div>
          {!activeRecord.draft_facts ? (
            <div className="draft-box">
              {activeRecord.route === 'not_customer'
                ? 'No reply needed'
                : 'No draft: needs a human'}
            </div>
          ) : loading ? (
            <div className="draft-box">Generating draft...</div>
          ) : draftResult ? (
            <div className="draft-box">
              <strong>
                Draft ({draftResult.draft_source}
                {draftResult.draft_source === 'llm_rejected_fallback' &&
                draftResult.fallback_reason
                  ? ` — ${draftResult.fallback_reason}`
                  : ''}
                ):
              </strong>{' '}
              {draftResult.draft}
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
