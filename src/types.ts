export interface RawEmail {
  id: string;
  received: string;
  subject: string;
  body: string;
}

export interface TicketRecord {
  ticket: string;
  product: string;
  status: string;
  visit_date: string | null;
  slot: string | null;
}

export interface ClientInboxData {
  about: string;
  client_brief: {
    from: string;
    received: string;
    message: string;
  };
  inbox: RawEmail[];
  open_tickets_export: {
    exported_at: string;
    note: string;
    tickets: TicketRecord[];
  };
}

export type Route =
  | 'escalate'
  | 'needs_info_or_owner'
  | 'not_customer'
  | 'draft_reply';

export type Priority = 'urgent' | 'high' | 'normal';

export type DraftSource = 'template' | 'llm' | 'llm_rejected_fallback';

export interface DraftFacts {
  ticket: string;
  product: string;
  status: string;
  visit_date: string | null;
  slot: string | null;
  exported_at_label: string;
  language: 'en' | 'hinglish';
  ops_action?: string;
}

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
  draft_source: DraftSource | null;
  fallback_reason: string | null;
  draft_facts: DraftFacts | null;
  status: 'needs_human_approval';
}

export interface TriageOutput {
  exported_at: string;
  total_emails: number;
  summary_by_route: Record<Route, number>;
  records: TriageRecord[];
}
