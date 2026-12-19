import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildTemplateDraft,
  formatExportedAt,
  generateDraft,
  validateDraft,
} from '../src/drafts.js';
import { loadLocalEnv, runTriage } from '../src/index.js';
import { redactPII } from '../src/redact.js';
import { routeInbox } from '../src/router.js';
import { extractTicket } from '../src/tickets.js';
import type { ClientInboxData, DraftFacts, TicketRecord } from '../src/types.js';

const data = JSON.parse(
  readFileSync(resolve('data/client-inbox.json'), 'utf-8')
) as ClientInboxData;

const routed = routeInbox(
  data.inbox,
  data.open_tickets_export.tickets,
  data.open_tickets_export.exported_at
);

const byId = new Map(routed.map((r) => [r.email.id, r]));

describe('escalation gate', () => {
  it('never routes m03, m11, or m20 to draft_reply', () => {
    for (const id of ['m03', 'm11', 'm20']) {
      const rec = byId.get(id)!;
      expect(rec.route).toBe('escalate');
      expect(rec.route).not.toBe('draft_reply');
    }
  });

  it('escalates m01/m07/m15 as a 3-contact case', () => {
    for (const id of ['m01', 'm07', 'm15']) {
      const rec = byId.get(id)!;
      expect(rec.caseId).toBe('CASE-SR-40112');
      expect(rec.contactCount).toBe(3);
      expect(rec.route).toBe('escalate');
    }
  });

  it('groups m12/m22 as 2 neutral contacts with one draft', () => {
    const m12 = byId.get('m12')!;
    const m22 = byId.get('m22')!;
    expect(m12.caseId).toBe('CASE-SR-40099');
    expect(m22.caseId).toBe('CASE-SR-40099');
    expect(m12.contactCount).toBe(2);
    expect(m12.isPrimaryInCase).toBe(true);
    expect(m22.isPrimaryInCase).toBe(false);
    expect(m12.route).toBe('draft_reply');
    expect(m22.route).toBe('draft_reply');
  });

  it('safety lexicon catches "sparking" and "overheating"', () => {
    const synthetic = routeInbox(
      [
        {
          id: 's1',
          received: '2026-12-11T10:00:00+05:30',
          subject: 'Plug issue',
          body: 'The microwave plug is sparking when turned on.',
        },
        {
          id: 's2',
          received: '2026-12-11T10:05:00+05:30',
          subject: 'Fridge',
          body: 'The compressor is overheating.',
        },
      ],
      data.open_tickets_export.tickets,
      data.open_tickets_export.exported_at
    );
    expect(synthetic[0].route).toBe('escalate');
    expect(synthetic[0].basis).toBe('safety_risk');
    expect(synthetic[1].route).toBe('escalate');
    expect(synthetic[1].basis).toBe('safety_risk');
  });
});

describe('not_customer guard', () => {
  it('never fires when an SR/KH ID is present', () => {
    const synthetic = routeInbox(
      [
        {
          id: 's3',
          received: '2026-12-11T10:00:00+05:30',
          subject: 'Update',
          body: 'technician will come in 15 minutes, SR-40111',
        },
      ],
      data.open_tickets_export.tickets,
      data.open_tickets_export.exported_at
    );
    expect(synthetic[0].route).not.toBe('not_customer');
  });
});

describe('status_not_draftable guard', () => {
  it('never drafts a closed-status ticket', () => {
    const synthetic = routeInbox(
      [
        {
          id: 's4',
          received: '2026-12-11T10:00:00+05:30',
          subject: 'Status',
          body: 'Just checking on SR-40093',
        },
      ],
      data.open_tickets_export.tickets,
      data.open_tickets_export.exported_at
    );
    expect(synthetic[0].route).toBe('needs_info_or_owner');
    expect(synthetic[0].basis).toBe('status_not_draftable');
  });
});

describe('PII redaction', () => {
  it('redacts Aadhaar on m08 and routes to needs_info_or_owner with sensitive_id', () => {
    const m08 = byId.get('m08')!;
    expect(m08.redactedBody).not.toContain('4521 8890 1234');
    expect(m08.redactedBody).toContain('[REDACTED_AADHAAR]');
    expect(m08.flags).toContain('sensitive_id');
    expect(m08.route).toBe('needs_info_or_owner');
  });

  it('redacts phone numbers on m03', () => {
    const res = redactPII(data.inbox.find((m) => m.id === 'm03')!.body);
    expect(res.hadPhone).toBe(true);
    expect(res.text).not.toContain('90000 11223');
    expect(res.text).toContain('[REDACTED_PHONE]');
  });
});

describe('ticket-ID parsing', () => {
  const ticketMap = new Map<string, TicketRecord>(
    data.open_tickets_export.tickets.map((t) => [t.ticket, t])
  );

  it('normalizes lowercase "sr 40133" to SR-40133', () => {
    const res = extractTicket('sr 40133 kab hoga please batao', ticketMap);
    expect(res.normalizedTicket).toBe('SR-40133');
    expect(res.ticketRecord?.ticket).toBe('SR-40133');
  });

  it('flags malformed ID SR-4011 on m14 and does not fuzzy-match', () => {
    const m14 = byId.get('m14')!;
    expect(m14.ticket).toBeNull();
    expect(m14.flags).toContain('malformed_ticket_id');
    expect(m14.route).toBe('needs_info_or_owner');
  });

  it('does not link m11 to SR-40133', () => {
    const m11 = byId.get('m11')!;
    expect(m11.ticket).toBeNull();
  });
});

describe('draft validator', () => {
  const exportedAtLabel = formatExportedAt(data.open_tickets_export.exported_at);
  const facts: DraftFacts = {
    ticket: 'SR-40087',
    product: 'Split AC',
    status: 'scheduled',
    visit_date: '2026-12-12',
    slot: '14:00-17:00',
    exported_at_label: exportedAtLabel,
    language: 'en',
  };

  it('rejects a draft with an invented date', () => {
    const res = validateDraft(
      `Hello, as of ${exportedAtLabel}, your Split AC SR-40087 is scheduled for 2026-12-19.`,
      facts
    );
    expect(res.valid).toBe(false);
    expect(res.reason).toContain('2026-12-19');
  });

  it('rejects "tomorrow" and "2 pm"', () => {
    const r1 = validateDraft(
      `Hello, as of ${exportedAtLabel}, your Split AC SR-40087 is scheduled for tomorrow.`,
      facts
    );
    expect(r1.valid).toBe(false);

    const r2 = validateDraft(
      `Hello, as of ${exportedAtLabel}, your Split AC SR-40087 is scheduled at 2 pm.`,
      facts
    );
    expect(r2.valid).toBe(false);
  });

  it('remains stateless when called with an amount-containing draft then a clean one', () => {
    const bad = validateDraft(
      `Hello, as of ${exportedAtLabel}, your Split AC SR-40087 fee is ₹500.`,
      facts
    );
    expect(bad.valid).toBe(false);

    const clean = validateDraft(buildTemplateDraft(facts), facts);
    expect(clean.valid).toBe(true);
  });
});

describe('output files PII check', () => {
  it('generated output in a temp dir contains no raw Aadhaar or phone number', async () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'triage-test-'));
    try {
      await runTriage(resolve('data/client-inbox.json'), tempDir);
      const triageJson = readFileSync(join(tempDir, 'triage.json'), 'utf-8');
      const reviewQueue = readFileSync(join(tempDir, 'review-queue.md'), 'utf-8');

      for (const content of [triageJson, reviewQueue]) {
        expect(content).not.toContain('4521 8890 1234');
        expect(content).not.toContain('90000 11223');
      }
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});

describe('generateDraft with mocked fetch', () => {
  const exportedAtLabel = formatExportedAt(data.open_tickets_export.exported_at);
  const facts: DraftFacts = {
    ticket: 'SR-40087',
    product: 'Split AC',
    status: 'scheduled',
    visit_date: '2026-12-12',
    slot: '14:00-17:00',
    exported_at_label: exportedAtLabel,
    language: 'en',
  };

  afterEach(() => {
    delete process.env.ANTHROPIC_API_KEY;
    vi.unstubAllGlobals();
  });

  it('a) returns draft_source "llm" for a valid Claude reply and sends only facts (no customer text/PII)', async () => {
    const validReply = `Hello, as of ${exportedAtLabel}, your Split AC SR-40087 is scheduled for Saturday, 12 December in the 14:00-17:00 slot.`;
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ content: [{ type: 'text', text: validReply }] }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await generateDraft(facts, { apiKey: 'test-key' });
    expect(res.draft_source).toBe('llm');
    expect(res.fallback_reason).toBeNull();
    expect(res.draft).toBe(validReply);
    expect(JSON.stringify(res)).not.toContain('test-key');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.anthropic.com/v1/messages');
    expect(fetchMock.mock.calls[0][1].headers['x-api-key']).toBe('test-key');
    expect(
      fetchMock.mock.calls[0][1].headers['anthropic-dangerous-direct-browser-access']
    ).toBeUndefined();

    const body = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    const promptText = body.messages[0].content as string;
    expect(promptText).toContain(JSON.stringify(facts));
    expect(promptText).not.toContain('4521 8890 1234');
    expect(promptText).not.toContain('90000 11223');
    expect(promptText).not.toContain('Status of my service request');
  });

  it('b) falls back to template with "llm_rejected_fallback" when reply has invented date, "tomorrow", or refund promise', async () => {
    for (const badText of [
      `As of ${exportedAtLabel}, scheduled for 2026-12-19.`,
      `As of ${exportedAtLabel}, technician will come tomorrow.`,
      `As of ${exportedAtLabel}, we will refund your amount.`,
    ]) {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({ content: [{ type: 'text', text: badText }] }),
        })
      );
      const res = await generateDraft(facts, { apiKey: 'test-key' });
      expect(res.draft_source).toBe('llm_rejected_fallback');
      expect(res.fallback_reason).toMatch(/^validator: /);
      expect(res.draft).toBe(buildTemplateDraft(facts));
    }
  });

  it('c) falls back to template with "llm_rejected_fallback" on fetch throw or HTTP 500', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));
    const errRes = await generateDraft(facts, { apiKey: 'test-key' });
    expect(errRes.draft_source).toBe('llm_rejected_fallback');
    expect(errRes.fallback_reason).toBe('exception: network down');
    expect(errRes.draft).toBe(buildTemplateDraft(facts));

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        text: async () => 'internal server error',
      })
    );
    const httpRes = await generateDraft(facts, { apiKey: 'test-key' });
    expect(httpRes.draft_source).toBe('llm_rejected_fallback');
    expect(httpRes.fallback_reason).toBe('http_500: internal server error');
    expect(httpRes.draft).toBe(buildTemplateDraft(facts));
  });

  it('d) uses template mode and never calls fetch when no API key is set', async () => {
    delete process.env.ANTHROPIC_API_KEY;
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const res = await generateDraft(facts);
    expect(res.draft_source).toBe('template');
    expect(res.fallback_reason).toBe('no_api_key');
    expect(res.draft).toBe(buildTemplateDraft(facts));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('e) accepts a reply with a non-text block first and valid text block second, and reports detailed empty_response when no text block exists', async () => {
    const validReply = `Hello, as of ${exportedAtLabel}, your Split AC SR-40087 is scheduled for Saturday, 12 December in the 14:00-17:00 slot.`;

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          stop_reason: 'end_turn',
          content: [
            { type: 'thinking', thinking: 'internal' },
            { type: 'text', text: validReply },
          ],
        }),
      })
    );
    const okRes = await generateDraft(facts, { apiKey: 'test-key' });
    expect(okRes.draft_source).toBe('llm');
    expect(okRes.fallback_reason).toBeNull();
    expect(okRes.draft).toBe(validReply);

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          stop_reason: 'max_tokens',
          content: [{ type: 'thinking', thinking: 'internal' }],
        }),
      })
    );
    const emptyRes = await generateDraft(facts, { apiKey: 'test-key' });
    expect(emptyRes.draft_source).toBe('llm_rejected_fallback');
    expect(emptyRes.fallback_reason).toBe(
      'empty_response: stop_reason=max_tokens, block_types=thinking'
    );
  });

  it('does not crash when .env is missing', () => {
    expect(() => loadLocalEnv(resolve('nonexistent-file-.env'))).not.toThrow();
  });

  it('f) rejects "Subject:" and "**" bold markdown, and accepts a clean 2-sentence reply', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          content: [
            {
              type: 'text',
              text: `Subject: Update\nHello, as of ${exportedAtLabel}, your Split AC SR-40087 is scheduled.`,
            },
          ],
        }),
      })
    );
    const subjRes = await generateDraft(facts, { apiKey: 'test-key' });
    expect(subjRes.draft_source).toBe('llm_rejected_fallback');
    expect(subjRes.fallback_reason).toContain('Subject:');

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          content: [
            {
              type: 'text',
              text: `Hello, as of ${exportedAtLabel}, your Split AC **SR-40087** is scheduled.`,
            },
          ],
        }),
      })
    );
    const mdRes = await generateDraft(facts, { apiKey: 'test-key' });
    expect(mdRes.draft_source).toBe('llm_rejected_fallback');
    expect(mdRes.fallback_reason).toContain('markdown');

    const cleanReply = `Hello, as of ${exportedAtLabel}, your Split AC service request SR-40087 is scheduled for Saturday, 12 December in the 14:00-17:00 slot. Please keep your phone reachable during this window.`;
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          content: [{ type: 'text', text: cleanReply }],
        }),
      })
    );
    const okRes = await generateDraft(facts, { apiKey: 'test-key' });
    expect(okRes.draft_source).toBe('llm');
    expect(okRes.fallback_reason).toBeNull();
    expect(okRes.draft).toBe(cleanReply);
  });

  it('g) rejects a reply missing the exact ticket ID and accepts one that includes it', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          content: [
            {
              type: 'text',
              text: `Hello, as of ${exportedAtLabel}, your Split AC service request is scheduled for Saturday, 12 December in the 14:00-17:00 slot.`,
            },
          ],
        }),
      })
    );
    const missingIdRes = await generateDraft(facts, { apiKey: 'test-key' });
    expect(missingIdRes.draft_source).toBe('llm_rejected_fallback');
    expect(missingIdRes.fallback_reason).toContain('SR-40087');

    const withIdReply = `Hello, as of ${exportedAtLabel}, your Split AC service request SR-40087 is scheduled for Saturday, 12 December in the 14:00-17:00 slot.`;
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          content: [{ type: 'text', text: withIdReply }],
        }),
      })
    );
    const okRes = await generateDraft(facts, { apiKey: 'test-key' });
    expect(okRes.draft_source).toBe('llm');
    expect(okRes.fallback_reason).toBeNull();
    expect(okRes.draft).toBe(withIdReply);
  });

  it('h) strips the API key from fallback_reason on a 401 response whose body echoes the key', async () => {
    const secretKey = 'sk-ant-secret-key-12345';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        text: async () => `invalid x-api-key: ${secretKey}`,
      })
    );
    const res = await generateDraft(facts, { apiKey: secretKey });
    expect(res.draft_source).toBe('llm_rejected_fallback');
    expect(res.fallback_reason).toContain('http_401:');
    expect(JSON.stringify(res)).not.toContain(secretKey);
  });

  it('i) sends anthropic-dangerous-direct-browser-access: "true" when isBrowser is true', async () => {
    const validReply = `Hello, as of ${exportedAtLabel}, your Split AC SR-40087 is scheduled for Saturday, 12 December in the 14:00-17:00 slot.`;
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ content: [{ type: 'text', text: validReply }] }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await generateDraft(facts, { apiKey: 'test-key', isBrowser: true });
    expect(
      fetchMock.mock.calls[0][1].headers['anthropic-dangerous-direct-browser-access']
    ).toBe('true');
  });
});
