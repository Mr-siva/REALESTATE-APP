import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import type { AiChatResponse } from '@srinivasa/shared';
import { api } from '../../lib/api';
import { errorMessage, Icon } from '../../components/ui';
import { PageHeader } from './AdminLayout';

interface Msg {
  id: number;
  role: 'user' | 'assistant';
  text: string;
  data?: AiChatResponse;
  error?: boolean;
  at: Date;
}

const STARTERS = ['How many users logged in today?', 'Top 5 most viewed properties', 'Pending site visits', 'Show the enquiry pipeline', 'Who signed up yesterday?', 'Give me a KPI summary'];

function ResultTable({ data }: { data: AiChatResponse }) {
  if (!data.rows.length) return null;
  return (
    <div className="mt-3 overflow-x-auto rounded-xl border border-hair bg-surface-low/60">
      <table className="w-full text-sm">
        <thead>
          <tr>
            {data.columns.map((c) => (
              <th key={c} className="admin-th">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-hair">
          {data.rows.map((r, i) => (
            <tr key={i}>
              {data.columns.map((c) => (
                <td key={c} className="px-4 py-2">
                  {typeof r[c] === 'boolean' ? (r[c] ? 'Yes' : 'No') : (r[c] ?? '—')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Assistant() {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const idRef = useRef(0);
  const m = useMutation({ mutationFn: (q: string) => api.admin.ai.chat(q) });

  useEffect(() => {
    // Newer browsers return a Promise from scrollIntoView; never return it from an effect.
    void end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [msgs]);

  async function ask(q: string) {
    const text = q.trim();
    if (!text || m.isPending) return;
    setInput('');
    setMsgs((x) => [...x, { id: ++idRef.current, role: 'user', text, at: new Date() }]);
    try {
      const r = await m.mutateAsync(text);
      setMsgs((x) => [...x, { id: ++idRef.current, role: 'assistant', text: r.reply, data: r, at: new Date() }]);
    } catch (e) {
      setMsgs((x) => [...x, { id: ++idRef.current, role: 'assistant', text: errorMessage(e), error: true, at: new Date() }]);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Intelligence"
        title="Srinivasa AI Executive Intelligence"
        actions={
          <button className="btn-outline btn-sm" onClick={() => setMsgs([])}>
            <Icon name="restart_alt" className="text-[18px]" /> Reset
          </button>
        }
      >
        Ask about logins, sign-ups, top properties, site visits, the enquiry pipeline, open jobs and KPIs. The assistant can only run a fixed set of safe, read-only
        reports — it never writes database queries or changes data.
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="label-caps text-slate-brand">Suggested:</span>
        {STARTERS.map((s) => (
          <button key={s} onClick={() => ask(s)} className="rounded-full border border-hair bg-white px-3 py-1.5 text-xs text-navy shadow-card hover:border-gold">
            {s}
          </button>
        ))}
      </div>

      <div className="card flex h-[calc(100vh-330px)] min-h-[420px] flex-col">
        <div className="flex-1 space-y-5 overflow-y-auto p-6" aria-live="polite">
          {msgs.length === 0 && (
            <div className="grid h-full place-items-center text-center">
              <div>
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-navy text-gold">
                  <Icon name="smart_toy" className="text-3xl" />
                </span>
                <p className="mt-4 font-display text-2xl text-navy">How can I help today?</p>
                <p className="mt-1 text-sm text-slate-brand">Pick a suggestion above or type a question below.</p>
              </div>
            </div>
          )}
          {msgs.map((msg) =>
            msg.role === 'user' ? (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-[75%] rounded-2xl rounded-br-sm bg-navy px-4 py-3 text-sm text-white">
                  {msg.text}
                  <p className="mt-1 text-right text-[10px] text-white/50">{msg.at.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</p>
                </div>
              </div>
            ) : (
              <div key={msg.id} className="flex gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-navy text-gold">
                  <Icon name="smart_toy" className="text-[18px]" />
                </span>
                <div className={`max-w-[85%] flex-1 rounded-2xl rounded-tl-sm border p-4 text-sm ${msg.error ? 'border-red-200 bg-red-50 text-red-800' : 'border-hair bg-white'}`}>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-gold-deep">
                    Srinivasa Telemetry Engine {msg.data?.query && <span className="ml-1 rounded bg-surface-low px-1.5 py-0.5 font-mono normal-case text-navy">{msg.data.query}</span>}
                  </p>
                  <p className="mt-1 text-navy">{msg.text}</p>
                  {msg.data && <ResultTable data={msg.data} />}
                  {msg.data && !msg.data.query && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {msg.data.suggestions.map((s) => (
                        <button key={s} onClick={() => ask(s)} className="rounded-full bg-surface-low px-3 py-1 text-xs text-navy hover:bg-gold/15">
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ),
          )}
          {m.isPending && <p className="pl-11 text-sm text-slate-brand">Analysing…</p>}
          <div ref={end} />
        </div>
        <form
          className="flex gap-2 border-t border-hair p-4"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            void ask(input);
          }}
        >
          <label htmlFor="ai-input" className="sr-only">
            Ask Srinivasa Intelligence
          </label>
          <input id="ai-input" className="input" placeholder="Ask Srinivasa Intelligence about logins, properties, visits…" value={input} onChange={(e) => setInput(e.target.value)} maxLength={500} />
          <button className="btn-primary" disabled={m.isPending || !input.trim()}>
            Ask <Icon name="arrow_upward" className="text-[18px]" />
          </button>
        </form>
      </div>
    </>
  );
}
