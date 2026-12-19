import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { formatExportedAt, generateDraft } from './drafts.js';
import { routeInbox } from './router.js';
import type {
  ClientInboxData,
  DraftFacts,
  Priority,
  Route,
  TriageOutput,
  TriageRecord,
} from './types.js';

const PRIORITY_ORDER: Record<Priority, number> = {
  urgent: 0,
  high: 1,
  normal: 2,
};

export function loadLocalEnv(envPath = resolve('.env')): void {
  try {
    if (existsSync(envPath)) {
      process.loadEnvFile(envPath);
    }
  } catch {
    // Ignore missing or unreadable .env; real env vars still apply.
  }
}

export async function runTriage(
  inputPath = resolve('data/client-inbox.json'),
  outputDir = resolve(process.env.OUTPUT_DIR?.trim() || 'output')
): Promise<TriageOutput> {
  const raw = readFileSync(inputPath, 'utf-8');
  const data = JSON.parse(raw) as ClientInboxData;

  const routed = routeInbox(
    data.inbox,
    data.open_tickets_export.tickets,
    data.open_tickets_export.exported_at
  );

  const exportedAtLabel = formatExportedAt(data.open_tickets_export.exported_at);
  const records: TriageRecord[] = [];

  for (const item of routed) {
    let draft: string | null = null;
    let draftSource: TriageRecord['draft_source'] = null;
    let fallbackReason: string | null = null;
    let draftFacts: DraftFacts | null = null;

    if (item.route === 'draft_reply' && item.isPrimaryInCase && item.ticketRecord) {
      draftFacts = {
        ticket: item.ticketRecord.ticket,
        product: item.ticketRecord.product,
        status: item.ticketRecord.status,
        visit_date: item.ticketRecord.visit_date,
        slot: item.ticketRecord.slot,
        exported_at_label: exportedAtLabel,
        language: item.language,
        ...(item.opsAction ? { ops_action: item.opsAction } : {}),
      };
      const result = await generateDraft(draftFacts, {
        apiKey: process.env.ANTHROPIC_API_KEY,
        model: process.env.ANTHROPIC_MODEL,
      });
      draft = result.draft;
      draftSource = result.draft_source;
      fallbackReason = result.fallback_reason;
    }

    records.push({
      id: item.email.id,
      case_id: item.caseId,
      contact_count: item.contactCount,
      primary_email_id: item.primaryEmailId,
      route: item.route,
      priority: item.priority,
      basis: item.basis,
      reason: item.reason,
      ticket: item.ticket,
      flags: item.flags,
      ops_action: item.opsAction,
      redacted_subject: item.redactedSubject,
      redacted_body: item.redactedBody,
      draft,
      draft_source: draftSource,
      fallback_reason: fallbackReason,
      draft_facts: draftFacts,
      status: 'needs_human_approval',
    });
  }

  const summary: Record<Route, number> = {
    escalate: 0,
    needs_info_or_owner: 0,
    not_customer: 0,
    draft_reply: 0,
  };
  for (const r of records) {
    summary[r.route] += 1;
  }

  const output: TriageOutput = {
    exported_at: data.open_tickets_export.exported_at,
    total_emails: records.length,
    summary_by_route: summary,
    records,
  };

  mkdirSync(outputDir, { recursive: true });
  writeFileSync(
    resolve(outputDir, 'triage.json'),
    JSON.stringify(output, null, 2) + '\n',
    'utf-8'
  );
  writeFileSync(
    resolve(outputDir, 'review-queue.md'),
    renderReviewQueue(output),
    'utf-8'
  );

  return output;
}

function renderReviewQueue(output: TriageOutput): string {
  const sorted = [...output.records].sort(
    (a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]
  );

  const lines: string[] = [
    '# Support Inbox Review Queue',
    '',
    `Snapshot: \`${output.exported_at}\` | Total emails: **${output.total_emails}** | All items require human approval.`,
    '',
    '## Summary by Route',
    '',
    `- **escalate**: ${output.summary_by_route.escalate}`,
    `- **needs_info_or_owner**: ${output.summary_by_route.needs_info_or_owner}`,
    `- **draft_reply**: ${output.summary_by_route.draft_reply}`,
    `- **not_customer**: ${output.summary_by_route.not_customer}`,
    '',
    '## Queue (Ordered by Priority)',
    '',
  ];

  for (const r of sorted) {
    lines.push(
      `### [${r.priority.toUpperCase()}] ${r.id} — ${r.route} (${r.basis})`
    );
    lines.push(
      `- **Case**: \`${r.case_id}\` (contacts: ${r.contact_count}) | **Ticket**: ${r.ticket ?? 'none'} | **Status**: \`${r.status}\``
    );
    if (r.flags.length > 0) {
      lines.push(`- **Flags**: ${r.flags.join(', ')}`);
    }
    if (r.ops_action) {
      lines.push(`- **Ops Action**: ${r.ops_action}`);
    }
    lines.push(`- **Reason**: ${r.reason}`);
    lines.push(`- **Redacted Subject**: ${r.redacted_subject}`);
    lines.push(`- **Redacted Body**: ${r.redacted_body}`);
    if (r.draft) {
      const sourceLabel = r.fallback_reason
        ? `${r.draft_source} — ${r.fallback_reason}`
        : r.draft_source;
      lines.push(`- **Draft (${sourceLabel})**: ${r.draft}`);
    } else if (r.route === 'draft_reply' && r.primary_email_id !== r.id) {
      lines.push(`- **Draft**: Reply covered by ${r.primary_email_id}'s draft`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

const isMain =
  process.argv[1] &&
  resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname);

if (isMain) {
  loadLocalEnv();
  runTriage()
    .then((output) => {
      if (process.env.ANTHROPIC_API_KEY?.trim()) {
        const accepted = output.records.filter((r) => r.draft_source === 'llm').length;
        const fallbacks = output.records.filter(
          (r) => r.draft_source === 'llm_rejected_fallback'
        );
        const reasons = Array.from(
          new Set(fallbacks.map((r) => r.fallback_reason).filter(Boolean))
        );
        const reasonSuffix = reasons.length > 0 ? ` (${reasons.join('; ')})` : '';
        console.log(
          `LLM drafts: ${accepted} accepted, ${fallbacks.length} fell back${reasonSuffix}`
        );
      }
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
