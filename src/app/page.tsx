'use client';

import { useState } from 'react';

type RunSnapshot = {
  runId: string;
  runCode: string | null;
  currentState: string;
  exposureCents: number;
  instruction: string | null;
  normalizedSnapshots: {
    stripe: { unitAmountCents: number; quantity: number; status: string; readAt: string } | null;
    notion: { scope: string; existingPriceCents: number; newCustomerPriceCents: number; readAt: string } | null;
    slack: { originalInstructionAvailable: boolean; currentRunCode: string | null; recoveryReceiptExists: boolean; readAt: string } | null;
  };
  mismatches: Array<{ provider: string; kind: string; expected: Record<string, unknown>; actual: Record<string, unknown> }>;
  plan: { expiresAt: string; actions: Array<{ actionId: string; type: string }> } | null;
  verification: { passes: boolean; checks: Array<{ passed: boolean; detail: string }> } | null;
  approvedAt: string | null;
  approvedBy: string | null;
  executedActionIds: string[];
  auditTrail: Array<{ sequence: number; event: string; detail: string; at: string }>;
  sanitizedFailure: { code: string; message?: string; provider?: string } | null;
};

const runCode = 'AMN-2027-0042';

function money(cents: number): string { return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100); }
function titleFor(action: string): string { return action.replaceAll('_', ' ').toLowerCase().replace(/(^| )\w/g, (letter) => letter.toUpperCase()); }
function value(item: unknown): string { return typeof item === 'number' && item > 100 ? money(item) : String(item ?? '—'); }

async function responseJson<T>(response: Response): Promise<T> {
  const payload = await response.json() as T & { error?: { message?: string } };
  if (!response.ok) throw new Error(payload.error?.message ?? 'Request failed.');
  return payload;
}

export default function HomePage() {
  const [run, setRun] = useState<RunSnapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('No recovery run is active. Start the synthetic TEST-mode workflow to inspect actual provider state.');
  const [error, setError] = useState<string | null>(null);
  const [reviewerToken, setReviewerToken] = useState('');

  async function refresh(runId: string): Promise<RunSnapshot> {
    const result = await responseJson<{ run: RunSnapshot }>(await fetch(`/api/runs/${runId}`, { cache: 'no-store' }));
    setRun(result.run);
    return result.run;
  }

  async function startRun() {
    setBusy(true); setError(null); setMessage('Creating a durable run and reading all three TEST-mode providers…');
    try {
      const id = `run-${Date.now()}`;
      const result = await responseJson<{ run: { runId: string } }>(await fetch('/api/runs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ runId: id, runCode }) }));
      await refresh(result.run.runId);
      setMessage('Inspection complete. The view below is populated from the persisted run snapshot.');
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Inspection failed.'); }
    finally { setBusy(false); }
  }

  async function createPlan() {
    if (!run) return;
    setBusy(true); setError(null); setMessage('Building a dependency-aware compensation preview bound to the inspected state…');
    try { await responseJson(await fetch(`/api/runs/${run.runId}/plan`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ runCode }) })); await refresh(run.runId); setMessage('Plan preview is ready. Nothing has been mutated.'); }
    catch (caught) { setError(caught instanceof Error ? caught.message : 'Plan creation failed.'); }
    finally { setBusy(false); }
  }

  async function approvePlan() {
    if (!run) return;
    if (!reviewerToken.trim()) { setError('Enter the configured local reviewer token before approving.'); return; }
    setBusy(true); setError(null); setMessage('Recording the exact human approval against the current plan hash…');
    try { await responseJson(await fetch(`/api/runs/${run.runId}/approve`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-amends-reviewer-token': reviewerToken.trim() }, body: JSON.stringify({ runCode, approvalMessage: `APPROVE ${runCode}` }) })); await refresh(run.runId); setMessage('Configured reviewer approval recorded. Recovery remains a separate explicit action.'); }
    catch (caught) { setError(caught instanceof Error ? caught.message : 'Approval failed.'); }
    finally { setBusy(false); }
  }

  async function recover() {
    if (!run) return;
    setBusy(true); setError(null); setMessage('Executing checkpointed compensations and verifying fresh provider rereads…');
    try { await responseJson(await fetch(`/api/runs/${run.runId}/recover`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })); await refresh(run.runId); setMessage('Recovery finished. The final state and verification checks below are live persisted evidence.'); }
    catch (caught) { setError(caught instanceof Error ? caught.message : 'Recovery failed.'); await refresh(run.runId).catch(() => undefined); }
    finally { setBusy(false); }
  }

  async function reset() {
    setBusy(true); setError(null);
    try { await responseJson(await fetch('/api/demo/reset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ allowReset: true }) })); setRun(null); setMessage('TEST world reset to the expected baseline. Inject the synthetic fault before inspection.'); }
    catch (caught) { setError(caught instanceof Error ? caught.message : 'Reset failed.'); }
    finally { setBusy(false); }
  }

  async function injectFault() {
    setBusy(true); setError(null);
    try { await responseJson(await fetch('/api/demo/fault', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ allowFault: true }) })); setRun(null); setMessage('Synthetic successful-but-wrong provider state injected. Start inspection to classify it.'); }
    catch (caught) { setError(caught instanceof Error ? caught.message : 'Fault injection failed.'); }
    finally { setBusy(false); }
  }

  const stripe = run?.normalizedSnapshots.stripe;
  const notion = run?.normalizedSnapshots.notion;
  const slack = run?.normalizedSnapshots.slack;

  return (
    <main className="amends-shell min-h-screen px-5 py-8 text-[#171717] sm:px-10 lg:px-16">
      <div className="mx-auto max-w-7xl">
        <header className="flex flex-col gap-6 border-b border-black/15 pb-8 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.28em] text-[#62605b]">AMENDS / RECOVERY CONTROL</p>
            <h1 className="amends-display max-w-3xl text-5xl leading-[0.95] sm:text-7xl">State drift deserves an explanation before it gets a mutation.</h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-[#62605b]">A deterministic reconciliation and compensation runtime for cross-provider workflows. The default path is a labeled local simulation with durable SQLite checkpoints.</p>
          </div>
          <div className="flex gap-3">
            <button className="template-pill px-4 py-2 text-sm font-semibold" disabled={busy} onClick={reset}>Reset baseline</button>
            <button className="template-pill px-4 py-2 text-sm font-semibold" disabled={busy} onClick={injectFault}>Inject fault</button>
            <button className="premium-action rounded-full bg-[#d9ff51] px-5 py-3 text-sm font-bold" disabled={busy} onClick={startRun}>{busy ? 'Working…' : 'Start inspection'}</button>
          </div>
        </header>

        <section className="grid gap-4 py-8 md:grid-cols-[1.5fr_1fr_1fr]">
          <div className="template-panel p-6"><p className="text-xs font-bold uppercase tracking-[0.2em] text-[#62605b]">Runtime status</p><p className="mt-3 text-2xl font-semibold">{run?.currentState ?? 'IDLE'}</p><p className="mt-2 text-sm leading-6 text-[#62605b]" role={error ? 'alert' : undefined} aria-live={error ? 'assertive' : 'polite'}>{error ?? message}</p></div>
          <div className="template-panel p-6"><p className="text-xs font-bold uppercase tracking-[0.2em] text-[#62605b]">Exposure</p><p className="mt-3 text-2xl font-semibold">{run ? money(run.exposureCents) : '—'}</p><p className="mt-2 text-sm text-[#62605b]">Derived from actual Stripe reread versus desired state.</p></div>
          <div className="template-panel p-6"><p className="text-xs font-bold uppercase tracking-[0.2em] text-[#62605b]">Approval</p><p className="mt-3 text-2xl font-semibold">{run?.approvedBy ?? 'Not granted'}</p><p className="mt-2 text-sm text-[#62605b]">Plan-hash and expiry bound.</p></div>
        </section>

        {run ? <>
          <section className="template-panel mb-4 p-6"><p className="text-xs font-bold uppercase tracking-[0.2em] text-[#62605b]">Original Slack instruction</p><p className="mt-3 max-w-4xl text-base leading-7">{run.instruction ?? 'Instruction evidence unavailable; manual review required.'}</p></section>
          <section className="grid gap-4 md:grid-cols-3">
            <ProviderCard name="Stripe" state={stripe ? `${money(stripe.unitAmountCents)} · ${stripe.quantity} seats · ${stripe.status}` : 'No snapshot'} detail={stripe?.readAt} drift={run.mismatches.some((item) => item.provider === 'Stripe')} />
            <ProviderCard name="Notion" state={notion ? `${notion.scope} · existing ${money(notion.existingPriceCents)} · new ${money(notion.newCustomerPriceCents)}` : 'No snapshot'} detail={notion?.readAt} drift={run.mismatches.some((item) => item.provider === 'Notion')} />
            <ProviderCard name="Slack" state={slack ? `instruction ${slack.originalInstructionAvailable ? 'available' : 'missing'} · receipt ${slack.recoveryReceiptExists ? 'recorded' : 'pending'}` : 'No snapshot'} detail={slack?.readAt} drift={false} />
          </section>

          <section className="grid gap-4 py-4 lg:grid-cols-2">
            <div className="template-panel p-6"><div className="flex items-center justify-between"><h2 className="text-xl font-semibold">Detected drift</h2><span className="template-pill px-3 py-1 text-xs font-bold">{run.mismatches.length} findings</span></div><div className="mt-5 space-y-3">{run.mismatches.length ? run.mismatches.map((mismatch) => <div className="rounded-xl border border-black/10 bg-white/60 p-4" key={`${mismatch.provider}-${mismatch.kind}`}><div className="flex justify-between gap-4"><strong>{mismatch.provider}</strong><span className="text-xs font-bold uppercase text-[#a04d35]">{mismatch.kind}</span></div><p className="mt-2 text-sm text-[#62605b]">Expected {Object.entries(mismatch.expected).map(([key, item]) => `${key}: ${value(item)}`).join(' · ')}</p><p className="text-sm text-[#62605b]">Observed {Object.entries(mismatch.actual).map(([key, item]) => `${key}: ${value(item)}`).join(' · ')}</p></div>) : <p className="text-sm text-[#62605b]">No drift has been classified.</p>}</div></div>
            <div className="template-panel p-6"><div className="flex items-center justify-between"><h2 className="text-xl font-semibold">Compensation plan</h2><span className="template-pill px-3 py-1 text-xs font-bold">{run.plan ? 'previewed' : 'not created'}</span></div>{run.plan ? <><ol className="mt-5 space-y-3">{run.plan.actions.map((action, index) => <li className="flex items-start gap-3 rounded-xl border border-black/10 bg-white/60 p-4" key={action.actionId}><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#171717] text-xs font-bold text-white">{index + 1}</span><div><strong className="text-sm">{titleFor(action.type)}</strong><p className="mt-1 text-xs text-[#62605b]">{run.executedActionIds.includes(action.actionId) ? 'Checkpoint complete' : 'Awaiting execution'} · {action.actionId}</p></div></li>)}</ol><p className="mt-4 text-xs text-[#62605b]">Expires {new Date(run.plan.expiresAt).toLocaleString()}</p></> : <p className="mt-5 text-sm text-[#62605b]">Preview the plan after inspection. The preview does not mutate providers.</p>}</div>
          </section>

          <section className="grid gap-4 pb-4 lg:grid-cols-[1fr_1.2fr]">
            <div className="template-panel p-6"><h2 className="text-xl font-semibold">Human boundary</h2><p className="mt-3 text-sm leading-6 text-[#62605b]">The local TEST reviewer token is required server-side; the actor is derived from configuration, not from the browser. The approval command is exact: <code>APPROVE {runCode}</code>.</p><label className="mt-4 block text-sm font-semibold" htmlFor="reviewer-token">Configured reviewer token</label><input id="reviewer-token" aria-label="Configured reviewer token" className="mt-2 w-full rounded-xl border border-black/20 bg-white px-4 py-3 text-sm" type="password" value={reviewerToken} onChange={(event) => setReviewerToken(event.target.value)} placeholder="Set AMENDS_REVIEWER_TOKEN or use local TEST token" /><div className="mt-5 flex flex-wrap gap-3"><button className="premium-action rounded-full bg-[#171717] px-5 py-3 text-sm font-bold text-white" disabled={busy || run.currentState !== 'MISMATCH_FOUND'} onClick={createPlan}>Preview plan</button><button className="premium-action rounded-full bg-[#d9ff51] px-5 py-3 text-sm font-bold" disabled={busy || run.currentState !== 'APPROVAL_PENDING'} onClick={approvePlan}>Record reviewer approval</button><button className="premium-action rounded-full border border-black/20 bg-white px-5 py-3 text-sm font-bold" disabled={busy || run.currentState !== 'APPROVED'} onClick={recover}>Execute and verify</button></div></div>
            <div className="template-panel p-6"><h2 className="text-xl font-semibold">Verification {run.verification ? `· ${run.verification.checks.filter((check) => check.passed).length}/5 passed` : ''}</h2>{run.verification ? <div className="mt-4 grid gap-3 sm:grid-cols-2">{run.verification.checks.map((check, index) => <div className="rounded-xl border border-black/10 bg-white/60 p-4" key={`${check.detail}-${index}`}><p className="text-sm font-semibold">{check.passed ? '✓' : '○'} {check.detail}</p></div>)}</div> : <p className="mt-4 text-sm text-[#62605b]">Fresh provider rereads will appear here after execution.</p>}</div>
          </section>

          <section className="template-panel mb-8 p-6"><div className="flex items-center justify-between"><h2 className="text-xl font-semibold">Audit trail</h2><span className="text-xs uppercase tracking-[0.18em] text-[#62605b]">persisted checkpoints</span></div><div className="mt-5 space-y-3">{run.auditTrail.map((entry) => <div className="grid gap-2 border-l-2 border-[#d9ff51] pl-4 sm:grid-cols-[150px_180px_1fr]" key={entry.sequence}><time className="text-xs text-[#62605b]">{new Date(entry.at).toLocaleTimeString()}</time><strong className="text-sm">{entry.event}</strong><span className="text-sm text-[#62605b]">{entry.detail}</span></div>)}</div></section>
        </> : <section className="template-panel p-12 text-center"><p className="text-xs font-bold uppercase tracking-[0.2em] text-[#62605b]">Empty state</p><h2 className="amends-display mt-4 text-4xl">Inspect the TEST world to begin.</h2><p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-[#62605b]">The dashboard intentionally starts without fabricated metrics. Every card, mismatch, checkpoint, and verification result is rendered only after the application creates and persists a run.</p></section>}
      </div>
    </main>
  );
}

function ProviderCard({ name, state, detail, drift }: { name: string; state: string; detail?: string; drift: boolean }) {
  return <div className="template-panel p-6"><div className="flex items-center justify-between"><p className="text-xs font-bold uppercase tracking-[0.2em] text-[#62605b]">{name}</p><span className={`template-pill px-3 py-1 text-xs font-bold ${drift ? 'bg-[#ffe0d8]' : 'bg-[#e9f7cc]'}`}>{drift ? 'drift' : 'observed'}</span></div><p className="mt-4 break-words text-lg font-semibold">{state}</p><p className="mt-3 text-xs text-[#62605b]">{detail ? new Date(detail).toLocaleString() : 'not read'}</p></div>;
}
