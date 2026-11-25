import { useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { PROPERTY_STATUSES, PROPERTY_STATUS_LABEL, PROPERTY_TYPES, PROPERTY_TYPE_LABEL, type PropertyFilter } from '@aurelia/shared';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useShortlistToggle } from '../../lib/useShortlist';
import { PropertyCard } from '../../components/PropertyCard';
import { Alert, EmptyState, errorMessage, Field, Icon, Spinner } from '../../components/ui';

const FILTER_KEYS = ['location', 'type', 'status', 'minBudgetLakh', 'maxBudgetLakh', 'minSize', 'maxSize', 'bhk', 'q', 'page'] as const;

export default function Properties() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const filter: Record<string, string> = {};
  for (const k of FILTER_KEYS) {
    const v = params.get(k);
    if (v) filter[k] = v;
  }
  const page = Number(filter.page ?? 1);
  const query: PropertyFilter = { ...(filter as unknown as PropertyFilter), page, pageSize: 9 };

  const { data: locations = [] } = useQuery({ queryKey: ['locations'], queryFn: api.properties.locations });
  const list = useQuery({
    queryKey: ['properties', user ? 'full' : 'public', query],
    queryFn: () => (user ? api.properties.list(query) : api.properties.publicList(query)),
    placeholderData: keepPreviousData,
  });
  const toggle = useShortlistToggle();

  function set(k: string, v: string) {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    if (k !== 'page') next.delete('page');
    setParams(next, { replace: true });
  }

  const totalPages = list.data ? Math.max(1, Math.ceil(list.data.total / list.data.pageSize)) : 1;

  return (
    <div className="container-page py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label-caps text-gold-deep">Portfolio</p>
          <h1 className="mt-2 text-4xl md:text-5xl">Properties &amp; Developments</h1>
          <p className="mt-2 text-slate-aurelia">
            {list.data ? `${list.data.total} MahaRERA-registered ${list.data.total === 1 ? 'property' : 'properties'}` : 'Loading portfolio…'}
            {!user && ' · Log in to see full specifications, maps and to book private visits.'}
          </p>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[280px_1fr]">
        <aside className="card h-fit space-y-4 p-5 lg:sticky lg:top-24" aria-label="Filters">
          <div className="flex items-center justify-between">
            <p className="font-semibold text-navy">Refine</p>
            <button className="text-xs font-semibold text-gold-deep" onClick={() => setParams(new URLSearchParams(), { replace: true })}>
              Clear all
            </button>
          </div>
          <Field label="Search" htmlFor="f-q">
            <input id="f-q" className="input" placeholder="Name, area or RERA no." defaultValue={filter.q ?? ''} onKeyDown={(e) => e.key === 'Enter' && set('q', (e.target as HTMLInputElement).value)} onBlur={(e) => set('q', e.target.value)} />
          </Field>
          <Field label="Location" htmlFor="f-loc">
            <select id="f-loc" className="input" value={filter.location ?? ''} onChange={(e) => set('location', e.target.value)}>
              <option value="">All locations</option>
              {locations.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </Field>
          <Field label="Property Type" htmlFor="f-type">
            <select id="f-type" className="input" value={filter.type ?? ''} onChange={(e) => set('type', e.target.value)}>
              <option value="">All types</option>
              {PROPERTY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {PROPERTY_TYPE_LABEL[t]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Status" htmlFor="f-status">
            <select id="f-status" className="input" value={filter.status ?? ''} onChange={(e) => set('status', e.target.value)}>
              <option value="">All statuses</option>
              {PROPERTY_STATUSES.map((t) => (
                <option key={t} value={t}>
                  {PROPERTY_STATUS_LABEL[t]}
                </option>
              ))}
            </select>
          </Field>
          <fieldset>
            <legend className="field-label">Budget (₹ Cr)</legend>
            <div className="grid grid-cols-2 gap-2">
              <input aria-label="Minimum budget in crore" className="input" type="number" min={0} step={0.5} placeholder="Min" defaultValue={filter.minBudgetLakh ? Number(filter.minBudgetLakh) / 100 : ''} onBlur={(e) => set('minBudgetLakh', e.target.value ? String(Math.round(Number(e.target.value) * 100)) : '')} />
              <input aria-label="Maximum budget in crore" className="input" type="number" min={0} step={0.5} placeholder="Max" defaultValue={filter.maxBudgetLakh ? Number(filter.maxBudgetLakh) / 100 : ''} onBlur={(e) => set('maxBudgetLakh', e.target.value ? String(Math.round(Number(e.target.value) * 100)) : '')} />
            </div>
          </fieldset>
          <fieldset>
            <legend className="field-label">Size (sq.ft)</legend>
            <div className="grid grid-cols-2 gap-2">
              <input aria-label="Minimum size" className="input" type="number" min={0} step={100} placeholder="Min" defaultValue={filter.minSize ?? ''} onBlur={(e) => set('minSize', e.target.value)} />
              <input aria-label="Maximum size" className="input" type="number" min={0} step={100} placeholder="Max" defaultValue={filter.maxSize ?? ''} onBlur={(e) => set('maxSize', e.target.value)} />
            </div>
          </fieldset>
          <fieldset>
            <legend className="field-label">BHK</legend>
            <div className="flex flex-wrap gap-2">
              {['', '2', '3', '4', '5', '6'].map((b) => (
                <button
                  key={b || 'any'}
                  type="button"
                  aria-pressed={(filter.bhk ?? '') === b}
                  onClick={() => set('bhk', b)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium ${(filter.bhk ?? '') === b ? 'border-navy bg-navy text-white' : 'border-navy/15 text-navy hover:border-navy'}`}
                >
                  {b ? `${b} BHK` : 'Any'}
                </button>
              ))}
            </div>
          </fieldset>
        </aside>

        <section aria-live="polite">
          {list.isLoading ? (
            <Spinner />
          ) : list.isError ? (
            <Alert>{errorMessage(list.error)}</Alert>
          ) : list.data!.items.length === 0 ? (
            <EmptyState icon="search_off" title="No properties match these filters">
              Try widening your budget or clearing a filter.
            </EmptyState>
          ) : (
            <>
              <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {list.data!.items.map((p) => (
                  <PropertyCard key={p.id} property={p} locked={!user} onToggleShortlist={user ? (prop) => toggle.mutate(prop) : undefined} />
                ))}
              </div>
              {totalPages > 1 && (
                <nav className="mt-10 flex items-center justify-center gap-2" aria-label="Pagination">
                  <button className="btn-ghost btn-sm" disabled={page <= 1} onClick={() => set('page', String(page - 1))} aria-label="Previous page">
                    <Icon name="chevron_left" />
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                    <button key={n} onClick={() => set('page', String(n))} aria-current={n === page ? 'page' : undefined} className={`h-9 w-9 rounded-lg text-sm ${n === page ? 'bg-navy text-white' : 'text-navy hover:bg-surface-low'}`}>
                      {n}
                    </button>
                  ))}
                  <button className="btn-ghost btn-sm" disabled={page >= totalPages} onClick={() => set('page', String(page + 1))} aria-label="Next page">
                    <Icon name="chevron_right" />
                  </button>
                </nav>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
