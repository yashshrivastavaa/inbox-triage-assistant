# Inbox Triage Assistant

Deterministic support-inbox triage and draft-reply tool for Kelvin Home Appliances. Every email is redacted for PII, routed by deterministic rules, and queued for human approval—nothing is ever sent automatically.

## Quick Start

```bash
npm install
npm start
```

This reads `data/client-inbox.json` and writes:
- `output/triage.json` — structured triage records for all 24 emails
- `output/review-queue.md` — human review queue ordered by priority (`urgent`, `high`, `normal`)

By default, `npm start` runs in deterministic template mode with no API key required. To optionally phrase `draft_reply` responses with Claude, copy `.env.example` to `.env` and set `ANTHROPIC_API_KEY` and `ANTHROPIC_MODEL`.

## Running Tests

```bash
npm test
```

## Reading `output/review-queue.md`

1. **Summary by Route** at the top shows counts for `escalate`, `needs_info_or_owner`, `draft_reply`, and `not_customer`.
2. **Queue** lists every email ordered by priority (`URGENT` → `HIGH` → `NORMAL`), showing the case ID, contact count, matched rule (`basis`), flags, redacted text, and any draft reply (`needs_human_approval`).

## Safety Design

- Routing is 100% deterministic; the model never decides who gets a reply or escalation.
- When `ANTHROPIC_API_KEY` is set, the model sees only structured ticket facts, never customer email text, subjects, or PII.
- Every LLM draft is gated by a strict validator that rejects invented dates, times, amounts, or commitments and falls back to a template.
- Nothing is ever sent automatically; all outputs are queued with `needs_human_approval`.

## LLM Mode

LLM phrasing is optional; deterministic template mode is the default. When `ANTHROPIC_API_KEY` is set (tested live with Claude), every LLM-generated draft still passes the strict validator and requires human approval before anything is sent.

## Live Demo

The `web/` Next.js viewer includes a **Try it live** panel where reviewers can pick any sample (`m01`–`m24`) and step through the pipeline. Triage fields (redacted text, ticket match, route, priority, rule) are precomputed at build time, while the draft step runs live in the browser—using template mode by default, or calling Anthropic directly if you paste an optional API key (stored in React state only, never sent to our server).

