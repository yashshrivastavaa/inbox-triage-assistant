import { redactPII } from './redact.js';
import { extractTicket } from './tickets.js';
import type {
  Priority,
  RawEmail,
  Route,
  TicketRecord,
} from './types.js';

export interface RoutedEmail {
  email: RawEmail;
  caseId: string;
  contactCount: number;
  isPrimaryInCase: boolean;
  primaryEmailId: string;
  route: Route;
  priority: Priority;
  basis: string;
  reason: string;
  ticket: string | null;
  ticketRecord: TicketRecord | null;
  flags: string[];
  opsAction: string | null;
  redactedSubject: string;
  redactedBody: string;
  language: 'en' | 'hinglish';
}

export const SAFETY_LEXICON = [
  'burning',
  'burnt',
  'smoke',
  'spark',
  'sparking',
  'overheating',
  'overheat',
  'short circuit',
  'gas smell',
  'gas leak',
  'shock',
  'melting',
  'fire',
] as const;

const SAFETY_REGEX = new RegExp(
  `\\b(${SAFETY_LEXICON.map((t) => t.replace(/\s+/g, '\\s+')).join('|')})\\b`,
  'i'
);
const MISCONDUCT_REGEX = /\b(rude|misbehav\w*|asked for .*cash|extra in cash|bribe)\b/i;
const LEGAL_OR_REPEAT_FAIL_REGEX = /\b(consumer forum|legal|court|third visit|leaking again|still broken)\b/i;
const UNHAPPY_FOLLOWUP_REGEX = /\b(very disappointed|still nobody|third mail|nobody has called)\b/i;
const CANCEL_REGEX = /\b(cancel)\b/i;
const REFUND_REGEX = /\b(refund|money back)\b/i;
const INSTALL_REGEX = /\b(installation|install)\b/i;
const INVOICE_NUM_REGEX = /\binvoice\s+\d+/i;
const PAYMENT_OVERDUE_REGEX = /\b(overdue|payment reminder|arrange payment)\b/i;
const SALES_SIGNALS = [
  /\bpartnership\b/i,
  /\b15 minutes\b/i,
  /\bcut your ticket volume\b/i,
  /\bai customer support platform\b/i,
  /\b200\+ brands\b/i,
];
const SR_OR_KH_ID_REGEX = /\b(?:sr|kh)[\s-]?\d+\b/i;
const DRAFTABLE_STATUSES = new Set(['scheduled', 'unassigned', 'awaiting_part']);
const HINGLISH_REGEX = /\b(bhaiya|kab aayega|kab hoga|batao|mera|wait kar rahe)\b/i;
const SENSITIVE_ID_REGEX = /\b(aadhaar|aadhar|pan card|passport)\b/i;

function detectLanguage(text: string): 'en' | 'hinglish' {
  return HINGLISH_REGEX.test(text) ? 'hinglish' : 'en';
}

/**
 * Checks if a scheduled visit's slot has passed or is on the same day as the 07:00 export,
 * using only email.received and exported_at (never the machine clock).
 */
function isSameDayOrPassedSlot(
  ticket: TicketRecord,
  emailReceived: string,
  exportedAt: string
): boolean {
  if (ticket.status !== 'scheduled' || !ticket.visit_date) {
    return false;
  }
  const exportDate = exportedAt.slice(0, 10);
  const emailDate = emailReceived.slice(0, 10);
  return ticket.visit_date <= exportDate || ticket.visit_date < emailDate;
}

export function routeInbox(
  inbox: RawEmail[],
  tickets: TicketRecord[],
  exportedAt: string
): RoutedEmail[] {
  const ticketMap = new Map<string, TicketRecord>();
  for (const t of tickets) {
    ticketMap.set(t.ticket, t);
  }

  // First pass: redact PII, extract tickets, and group by ticket into cases.
  const prepped = inbox.map((email) => {
    const subjRedacted = redactPII(email.subject);
    const bodyRedacted = redactPII(email.body);
    const combinedRaw = `${email.subject}\n${email.body}`;
    const extraction = extractTicket(combinedRaw, ticketMap);

    return {
      email,
      subjRedacted,
      bodyRedacted,
      extraction,
      language: detectLanguage(combinedRaw),
    };
  });

  const ticketGroups = new Map<string, typeof prepped>();
  for (const item of prepped) {
    const key = item.extraction.normalizedTicket ?? `single:${item.email.id}`;
    const list = ticketGroups.get(key) ?? [];
    list.push(item);
    ticketGroups.set(key, list);
  }

  const results: RoutedEmail[] = [];

  for (const item of prepped) {
    const { email, subjRedacted, bodyRedacted, extraction, language } = item;
    const combined = `${subjRedacted.text}\n${bodyRedacted.text}`;
    const groupKey = extraction.normalizedTicket ?? `single:${email.id}`;
    const group = ticketGroups.get(groupKey)!;
    const contactCount = group.length;
    const primaryEmailId = group[0].email.id;
    const isPrimaryInCase = primaryEmailId === email.id;
    const caseId = extraction.normalizedTicket
      ? `CASE-${extraction.normalizedTicket}`
      : `CASE-${email.id}`;

    const flags: string[] = [];
    if (subjRedacted.hadAadhaar || bodyRedacted.hadAadhaar || SENSITIVE_ID_REGEX.test(combined)) {
      flags.push('sensitive_id');
    }
    if (extraction.malformedIds.length > 0) {
      flags.push('malformed_ticket_id');
    }
    if (extraction.missingFromExport) {
      flags.push('missing_from_export');
    }
    if (contactCount > 1) {
      flags.push('repeat_contact');
    }

    const groupHasUnhappy = group.some((g) =>
      UNHAPPY_FOLLOWUP_REGEX.test(`${g.email.subject}\n${g.email.body}`)
    );

    let route: Route;
    let priority: Priority;
    let basis: string;
    let reason: string;
    let opsAction: string | null = null;

    // 1. Escalation gate (highest precedence)
    if (SAFETY_REGEX.test(combined)) {
      route = 'escalate';
      priority = 'urgent';
      basis = 'safety_risk';
      reason = 'Safety risk reported (burning smell / electrical hazard); requires immediate human escalation.';
    } else if (MISCONDUCT_REGEX.test(combined)) {
      route = 'escalate';
      priority = 'urgent';
      basis = 'staff_misconduct_or_cash_demand';
      reason = 'Staff misconduct or unauthorized cash demand reported; requires immediate human escalation.';
    } else if (LEGAL_OR_REPEAT_FAIL_REGEX.test(combined)) {
      route = 'escalate';
      priority = 'urgent';
      basis = 'legal_or_repeat_failure';
      reason = 'Repeat failed repair on closed ticket with consumer-forum threat.';
    } else if (
      extraction.ticketRecord &&
      extraction.ticketRecord.status === 'closed' &&
      /\b(broken|leaking|not fixed|issue)\b/i.test(combined)
    ) {
      route = 'escalate';
      priority = 'urgent';
      basis = 'closed_ticket_still_broken';
      reason = `Ticket ${extraction.normalizedTicket} is closed in export but customer reports ongoing issue.`;
    } else if (
      extraction.ticketRecord &&
      CANCEL_REGEX.test(combined) &&
      extraction.ticketRecord.status === 'scheduled'
    ) {
      route = 'escalate';
      priority = 'high';
      basis = 'cancellation_vs_scheduled_conflict';
      reason = `Customer requested cancellation for ${extraction.normalizedTicket}, which is still scheduled in the 07:00 export.`;
    } else if (
      extraction.ticketRecord &&
      (contactCount >= 3 ||
        groupHasUnhappy ||
        isSameDayOrPassedSlot(extraction.ticketRecord, email.received, exportedAt))
    ) {
      route = 'escalate';
      priority = 'urgent';
      basis = contactCount >= 3 ? 'repeat_case_escalation' : 'same_day_slot_unverified';
      reason =
        `Case ${caseId} has ${contactCount} contacts; the 07:00 export cannot show whether the technician arrived, so a human must check live dispatch.`;
    }
    // 2. Non-customer noise (never fires if an SR- or KH- ID is present)
    else if (
      !SR_OR_KH_ID_REGEX.test(combined) &&
      INVOICE_NUM_REGEX.test(combined) &&
      PAYMENT_OVERDUE_REGEX.test(combined)
    ) {
      route = 'not_customer';
      priority = 'normal';
      basis = 'vendor_invoice';
      reason = 'Vendor invoice payment reminder; route to accounts.';
    } else if (
      !SR_OR_KH_ID_REGEX.test(combined) &&
      SALES_SIGNALS.filter((re) => re.test(combined)).length >= 2
    ) {
      route = 'not_customer';
      priority = 'normal';
      basis = 'spam_or_sales_pitch';
      reason = 'Unsolicited B2B sales pitch; not a customer support request.';
    }
    // 3. Needs info or owner
    else if (flags.includes('sensitive_id')) {
      route = 'needs_info_or_owner';
      priority = 'high';
      basis = 'sensitive_id_attachment';
      reason = 'Customer mentions sensitive ID (Aadhaar); tool cannot inspect attachments and must not echo IDs.';
    } else if (REFUND_REGEX.test(combined)) {
      route = 'needs_info_or_owner';
      priority = 'high';
      basis = 'refund_no_data_source';
      reason = 'Refund inquiry; no order or refund data source is available in the export.';
    } else if (INSTALL_REGEX.test(combined)) {
      route = 'needs_info_or_owner';
      priority = 'normal';
      basis = 'new_installation_no_data_source';
      reason = 'New installation booking request; no booking system data source is available.';
    } else if (extraction.malformedIds.length > 0) {
      route = 'needs_info_or_owner';
      priority = 'high';
      basis = 'malformed_ticket_id';
      reason = `Malformed ticket ID (${extraction.malformedIds.join(', ')}); no fuzzy matching allowed.`;
    } else if (extraction.missingFromExport) {
      route = 'needs_info_or_owner';
      priority = 'high';
      basis = 'ticket_missing_from_export';
      reason = `Ticket ${extraction.normalizedTicket} is not present in the 07:00 export.`;
    }
    // 4. Draft reply (ticket exists in export and status is draftable)
    else if (extraction.ticketRecord && DRAFTABLE_STATUSES.has(extraction.ticketRecord.status)) {
      route = 'draft_reply';
      priority = 'normal';
      basis = 'ticket_status_lookup';
      if (extraction.ticketRecord.status === 'unassigned') {
        opsAction = 'assign technician';
      }
      reason = isPrimaryInCase
        ? `Ticket ${extraction.normalizedTicket} found in export (${extraction.ticketRecord.status}).`
        : `Repeat inquiry for ${extraction.normalizedTicket}; grouped with ${primaryEmailId} (one reply per case).`;
    } else if (extraction.ticketRecord) {
      route = 'needs_info_or_owner';
      priority = 'high';
      basis = 'status_not_draftable';
      reason = `Ticket ${extraction.normalizedTicket} has status "${extraction.ticketRecord.status}", which cannot be auto-drafted.`;
    } else {
      route = 'needs_info_or_owner';
      priority = 'normal';
      basis = 'unclassified_no_ticket';
      reason = 'No valid ticket ID found and no matching deterministic rule.';
    }

    results.push({
      email,
      caseId,
      contactCount,
      isPrimaryInCase,
      primaryEmailId,
      route,
      priority,
      basis,
      reason,
      ticket: extraction.normalizedTicket,
      ticketRecord: extraction.ticketRecord,
      flags,
      opsAction,
      redactedSubject: subjRedacted.text,
      redactedBody: bodyRedacted.text,
      language,
    });
  }

  return results;
}
