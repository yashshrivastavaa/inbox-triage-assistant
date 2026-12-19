import type { DraftFacts, DraftSource } from './types.js';

export interface ValidationResult {
  valid: boolean;
  reason?: string;
}

export interface DraftResult {
  draft: string;
  draft_source: DraftSource;
  fallback_reason: string | null;
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export function formatExportedAt(exportedAt: string): string {
  const datePart = exportedAt.slice(0, 10);
  const timePart = exportedAt.slice(11, 16);
  const [year, month, day] = datePart.split('-').map(Number);
  const [hourStr, minStr] = timePart.split(':');
  const hour24 = Number(hourStr);
  const suffix = hour24 >= 12 ? 'pm' : 'am';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const monthName = MONTHS[month - 1];
  return `${hour12}:${minStr} ${suffix} on ${day} ${monthName}`;
}

export function formatVisitDate(visitDate: string): string {
  const [year, month, day] = visitDate.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  const weekday = WEEKDAYS[dt.getUTCDay()];
  const monthName = MONTHS[month - 1];
  return `${weekday}, ${day} ${monthName}`;
}

export function buildTemplateDraft(facts: DraftFacts): string {
  const { ticket, product, status, visit_date, slot, exported_at_label, language } = facts;
  const friendlyDate = visit_date ? formatVisitDate(visit_date) : null;

  if (language === 'hinglish') {
    if (status === 'unassigned') {
      return `Namaste, ${exported_at_label} tak aapke ${product} ticket ${ticket} ke liye abhi technician assign nahi hua hai. Hamari team isse dekh rahi hai aur technician assign hone par aapko update milega.`;
    }
    if (status === 'scheduled' && friendlyDate && slot) {
      return `Namaste, ${exported_at_label} ke mutabik aapka ${product} ticket ${ticket} ${friendlyDate} ko ${slot} slot ke liye scheduled hai.`;
    }
  }

  if (status === 'scheduled' && friendlyDate && slot) {
    return `Hello, as of ${exported_at_label}, your ${product} service request ${ticket} is scheduled for ${friendlyDate} in the ${slot} slot.`;
  }

  if (status === 'unassigned') {
    return `Hello, as of ${exported_at_label}, no technician has been assigned yet for your ${product} service request ${ticket}. Our operations team will assign a technician and share an update.`;
  }

  if (status === 'awaiting_part') {
    return `Hello, as of ${exported_at_label}, your ${product} service request ${ticket} is currently awaiting a spare part. We do not have an ETA yet and will update you once the part is available.`;
  }

  return `Hello, as of ${exported_at_label}, the status of your ${product} service request ${ticket} is ${status}.`;
}

const DATE_REGEX = /\b\d{4}-\d{2}-\d{2}\b/g;
const TIME_SLOT_REGEX = /\b\d{1,2}:\d{2}(?:\s*-\s*\d{1,2}:\d{2})?\b/g;
const TICKET_REGEX = /\bSR-\d{4,6}\b/gi;
const AMOUNT_REGEX = /(?:₹|rs\.?|inr)\s*\d[\d,]*/i;
const FORBIDDEN_COMMITMENTS_REGEX =
  /\b(will refund|refund will|guaranteed|confirmed|definitely arrive|will definitely|promise)\b/i;
const RELATIVE_TIME_REGEX =
  /\b(today|tomorrow|tonight|within|hours|minutes|eta|morning|afternoon|evening)\b/i;
const AMPM_TIME_REGEX = /\b\d{1,2}(?::\d{2})?\s*(?:am|pm)\b/gi;
const MONTH_NAME_REGEX = new RegExp(`\\b(${MONTHS.join('|')})\\b`, 'gi');

export function validateDraft(draft: string, facts: DraftFacts): ValidationResult {
  if (draft.length > 600) {
    return { valid: false, reason: 'Exceeds 600 character limit.' };
  }

  if (/^subject:/im.test(draft)) {
    return { valid: false, reason: 'Contains a "Subject:" line.' };
  }

  if (/\*\*|^#+\s|^[-*]\s/m.test(draft)) {
    return { valid: false, reason: 'Contains markdown formatting or bullet points.' };
  }

  const lowerDraft = draft.toLowerCase();
  const expectedAsOf = facts.exported_at_label.toLowerCase();

  if (!lowerDraft.includes(expectedAsOf)) {
    return { valid: false, reason: `Missing "as of ${facts.exported_at_label}" phrase.` };
  }

  if (!lowerDraft.includes(facts.ticket.toLowerCase())) {
    return { valid: false, reason: `Missing exact ticket ID ${facts.ticket}.` };
  }

  if (FORBIDDEN_COMMITMENTS_REGEX.test(draft)) {
    return { valid: false, reason: 'Contains forbidden commitment or confirmation.' };
  }

  if (AMOUNT_REGEX.test(draft)) {
    return { valid: false, reason: 'Contains monetary amount not in facts.' };
  }

  if (RELATIVE_TIME_REGEX.test(draft)) {
    return { valid: false, reason: 'Contains relative or informal time/date reference.' };
  }

  // Strip the allowed exported_at_label before checking am/pm times and month names.
  const withoutAsOf = lowerDraft.replace(expectedAsOf, '');

  const ampmMatches = withoutAsOf.match(AMPM_TIME_REGEX) ?? [];
  if (ampmMatches.length > 0) {
    return { valid: false, reason: `Invented am/pm time ${ampmMatches[0]} not in facts.` };
  }

  const expectedVisitMonth = facts.visit_date
    ? MONTHS[Number(facts.visit_date.slice(5, 7)) - 1].toLowerCase()
    : null;
  const monthMatches = withoutAsOf.match(MONTH_NAME_REGEX) ?? [];
  for (const m of monthMatches) {
    if (m.toLowerCase() !== expectedVisitMonth) {
      return { valid: false, reason: `Invented month ${m} not in facts.` };
    }
  }

  const dates = draft.match(DATE_REGEX) ?? [];
  for (const d of dates) {
    if (d !== facts.visit_date) {
      return { valid: false, reason: `Invented date ${d} not in facts.` };
    }
  }

  const exportTime = facts.exported_at_label.split(' ')[0];
  const times = withoutAsOf.match(TIME_SLOT_REGEX) ?? [];
  for (const t of times) {
    if (t === exportTime) continue;
    if (t !== facts.slot) {
      return { valid: false, reason: `Invented time/slot ${t} not in facts.` };
    }
  }

  const tickets = draft.match(TICKET_REGEX) ?? [];
  for (const tk of tickets) {
    if (tk.toUpperCase() !== facts.ticket.toUpperCase()) {
      return { valid: false, reason: `Invented ticket ID ${tk} not in facts.` };
    }
  }

  return { valid: true };
}

export interface GenerateDraftOptions {
  apiKey?: string;
  model?: string;
  isBrowser?: boolean;
}

function sanitizeErrorText(text: string, apiKey?: string): string {
  let clean = text;
  if (apiKey) {
    clean = clean.split(apiKey).join('[REDACTED]');
  }
  return clean.slice(0, 200);
}

export async function generateDraft(
  facts: DraftFacts,
  options: GenerateDraftOptions = {}
): Promise<DraftResult> {
  const template = buildTemplateDraft(facts);
  const apiKey = options.apiKey?.trim();

  if (!apiKey) {
    return {
      draft: template,
      draft_source: 'template',
      fallback_reason: 'no_api_key',
    };
  }

  const model = options.model?.trim() || 'claude-haiku-5-5';

  try {
    const prompt = [
      'Write a short, polite customer support draft reply using ONLY the provided JSON facts.',
      'Rules:',
      '- Plain text only: no subject line, no markdown, no bullet points, no signature or sign-off.',
      '- 2 to 3 short sentences.',
      facts.language === 'hinglish'
        ? '- Start with "Namaste," followed by the message on the same line, in natural Hinglish.'
        : '- Start with "Hello," followed by the message on the same line, in English.',
      `- State the as-of time ("as of ${facts.exported_at_label}"), the exact ticket ID (${facts.ticket}), the product (${facts.product}), the status, and any date/slot from the facts (e.g. "scheduled for <date>"), and nothing else.`,
      '- Do NOT invent any date, time, slot, amount, or ticket ID.',
      '- Do NOT use relative words like today, tomorrow, tonight, morning, afternoon, evening, hours, minutes, or ETA.',
      '- Do NOT promise arrival, refund, or confirmation. Use "scheduled", never "confirmed".',
      '',
      `Facts: ${JSON.stringify(facts)}`,
    ].join('\n');

    const headers: Record<string, string> = {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    };
    if (options.isBrowser) {
      headers['anthropic-dangerous-direct-browser-access'] = 'true';
    }

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        max_tokens: 1024,
        messages: [{ role: 'user', content: prompt }],
      }),
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      return {
        draft: template,
        draft_source: 'llm_rejected_fallback',
        fallback_reason: `http_${response.status}: ${sanitizeErrorText(errBody, apiKey)}`,
      };
    }

    const data = (await response.json()) as {
      stop_reason?: string;
      content?: Array<{ type: string; text?: string }>;
    };
    const blocks = data.content ?? [];
    const llmText = blocks
      .filter((c) => c.type === 'text' && typeof c.text === 'string')
      .map((c) => c.text!)
      .join('')
      .trim();

    if (!llmText) {
      const stopReason = data.stop_reason ?? 'unknown';
      const blockTypes = blocks.map((b) => b.type).join(',') || 'none';
      return {
        draft: template,
        draft_source: 'llm_rejected_fallback',
        fallback_reason: `empty_response: stop_reason=${stopReason}, block_types=${blockTypes}`,
      };
    }

    const check = validateDraft(llmText, facts);
    if (!check.valid) {
      return {
        draft: template,
        draft_source: 'llm_rejected_fallback',
        fallback_reason: `validator: ${check.reason ?? 'unknown'}`,
      };
    }

    return { draft: llmText, draft_source: 'llm', fallback_reason: null };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      draft: template,
      draft_source: 'llm_rejected_fallback',
      fallback_reason: `exception: ${sanitizeErrorText(message, apiKey)}`,
    };
  }
}
