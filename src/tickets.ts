import type { TicketRecord } from './types.js';

export interface TicketExtraction {
  normalizedTicket: string | null;
  malformedIds: string[];
  ticketRecord: TicketRecord | null;
  missingFromExport: boolean;
}

const VALID_SR_REGEX = /\bsr[\s-]?(\d{5})\b/gi;
const ANY_SR_REGEX = /\bsr[\s-]?(\d+)\b/gi;

/**
 * Extracts and normalizes SR-XXXXX ticket IDs without fuzzy matching.
 * Flags malformed SR IDs (e.g., SR-4011) and IDs absent from the export.
 */
export function extractTicket(
  text: string,
  ticketMap: Map<string, TicketRecord>
): TicketExtraction {
  const validMatches: string[] = [];
  let match: RegExpExecArray | null;

  VALID_SR_REGEX.lastIndex = 0;
  while ((match = VALID_SR_REGEX.exec(text)) !== null) {
    validMatches.push(`SR-${match[1]}`);
  }

  const malformedIds: string[] = [];
  ANY_SR_REGEX.lastIndex = 0;
  while ((match = ANY_SR_REGEX.exec(text)) !== null) {
    if (match[1].length !== 5) {
      malformedIds.push(`SR-${match[1]}`);
    }
  }

  const normalizedTicket = validMatches.length > 0 ? validMatches[0] : null;
  if (!normalizedTicket) {
    return {
      normalizedTicket: null,
      malformedIds,
      ticketRecord: null,
      missingFromExport: false,
    };
  }

  const ticketRecord = ticketMap.get(normalizedTicket) ?? null;
  return {
    normalizedTicket,
    malformedIds,
    ticketRecord,
    missingFromExport: ticketRecord === null,
  };
}
