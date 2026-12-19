import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import TriageViewer, { type TriageData } from '../components/TriageViewer';
import TryItLive from '../components/TryItLive';

const GITHUB_REPO_URL = 'https://github.com/yashshrivastavaa/inbox-triage-assistant';

export default function HomePage() {
  const raw = readFileSync(resolve(process.cwd(), 'data/triage.json'), 'utf-8');
  const data = JSON.parse(raw) as TriageData;

  return (
    <main className="container">
      <header className="header">
        <h1>Inbox Triage Assistant</h1>
        <p className="subtitle">
          Sample data is invented. Every item needs human approval. Nothing is ever sent.
        </p>
        <p className="subtitle">
          Drafts shown were generated without a model (template mode); the optional Claude mode is described in the repo README.
        </p>
        <div className="snapshot">
          <span>Export: {data.exported_at}</span>
          <span>Total emails: {data.total_emails}</span>
          <a href={GITHUB_REPO_URL} target="_blank" rel="noreferrer">
            GitHub Repo
          </a>
        </div>
      </header>

      <TryItLive records={data.records} />

      <TriageViewer data={data} />

      <section className="how-it-works">
        <h2>How it works</h2>
        <ul>
          <li>Redact PII (Aadhaar numbers, phone numbers, emails) before any processing.</li>
          <li>Route every email with deterministic rules, never an LLM.</li>
          <li>Draft replies only from verified ticket facts and validate every draft.</li>
          <li>Human approves every item before anything is ever sent.</li>
        </ul>
      </section>
    </main>
  );
}
