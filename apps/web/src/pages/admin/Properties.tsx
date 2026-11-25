import { useRef, useState, type FormEvent } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  formatPriceRange,
  formatSqftRange,
  PROPERTY_STATUSES,
  PROPERTY_STATUS_LABEL,
  PROPERTY_TYPES,
  PROPERTY_TYPE_LABEL,
  type Property,
  type PropertyInput,
  type PropertyStatus,
  type PropertyType,
} from '@aurelia/shared';
import { api } from '../../lib/api';
import { Alert, EmptyState, errorMessage, Field, Icon, Modal, Spinner } from '../../components/ui';
import { PageHeader } from './AdminLayout';

type FormState = Omit<PropertyInput, 'amenities' | 'imageUrls' | 'latitude' | 'longitude'> & {
  amenities: string;
  imageUrls: string;
  latitude: string;
  longitude: string;
  priceMinCr: string;
  priceMaxCr: string;
};

const EMPTY: FormState = {
  title: '',
  type: 'APARTMENT',
  status: 'NEW_LAUNCH',
  priceMinLakh: 0,
  priceMaxLakh: 0,
  priceMinCr: '',
  priceMaxCr: '',
  reraNumber: '',
  location: '',
  address: '',
  latitude: '',
  longitude: '',
  sizeMinSqft: 0,
  sizeMaxSqft: 0,
  bhk: 3,
  bathrooms: 3,
  floor: '',
  facing: '',
  parking: 2,
  amenities: '',
  description: '',
  imageUrls: '',
  published: false,
  featured: false,
};

function toForm(p: Property): FormState {
  return {
    ...EMPTY,
    ...p,
    priceMinCr: String(p.priceMinLakh / 100),
    priceMaxCr: String(p.priceMaxLakh / 100),
    latitude: p.latitude?.toString() ?? '',
    longitude: p.longitude?.toString() ?? '',
    amenities: p.amenities.join(', '),
    imageUrls: p.images.map((i) => i.url).join('\n'),
  };
}

function toInput(f: FormState): PropertyInput {
  const num = (v: string) => (v.trim() === '' ? null : Number(v));
  return {
    title: f.title,
    type: f.type,
    status: f.status,
    priceMinLakh: Math.round(Number(f.priceMinCr) * 100),
    priceMaxLakh: Math.round(Number(f.priceMaxCr) * 100),
    reraNumber: f.reraNumber,
    location: f.location,
    address: f.address,
    latitude: num(f.latitude),
    longitude: num(f.longitude),
    sizeMinSqft: Number(f.sizeMinSqft),
    sizeMaxSqft: Number(f.sizeMaxSqft),
    bhk: Number(f.bhk),
    bathrooms: Number(f.bathrooms),
    floor: f.floor,
    facing: f.facing,
    parking: Number(f.parking),
    amenities: f.amenities.split(',').map((s) => s.trim()).filter(Boolean),
    description: f.description,
    imageUrls: f.imageUrls.split('\n').map((s) => s.trim()).filter(Boolean),
    published: !!f.published,
    featured: !!f.featured,
  };
}

function PropertyForm({ initial, onDone }: { initial: Property | null; onDone: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState<FormState>(initial ? toForm(initial) : EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const files = useRef<HTMLInputElement>(null);
  const set = (k: keyof FormState) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const input = toInput(f);
      const saved = initial ? await api.admin.properties.update(initial.id, input) : await api.admin.properties.create(input);
      const picked = files.current?.files;
      if (picked && picked.length) {
        const fd = new FormData();
        Array.from(picked).forEach((file) => fd.append('images', file));
        await api.admin.properties.uploadImages(saved.id, fd);
      }
      await qc.invalidateQueries({ queryKey: ['admin-properties'] });
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <fieldset className="grid gap-4 md:grid-cols-2">
        <legend className="label-caps mb-3 text-gold-deep">Identity &amp; Compliance</legend>
        <div className="md:col-span-2">
          <Field label="Title" htmlFor="p-title">
            <input id="p-title" className="input" value={f.title} onChange={set('title')} required minLength={3} />
          </Field>
        </div>
        <Field label="Type" htmlFor="p-type">
          <select id="p-type" className="input" value={f.type} onChange={(e) => setF((s) => ({ ...s, type: e.target.value as PropertyType }))}>
            {PROPERTY_TYPES.map((t) => (
              <option key={t} value={t}>
                {PROPERTY_TYPE_LABEL[t]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Status" htmlFor="p-status">
          <select id="p-status" className="input" value={f.status} onChange={(e) => setF((s) => ({ ...s, status: e.target.value as PropertyStatus }))}>
            {PROPERTY_STATUSES.map((t) => (
              <option key={t} value={t}>
                {PROPERTY_STATUS_LABEL[t]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="MahaRERA Registration No." htmlFor="p-rera">
          <input id="p-rera" className="input" value={f.reraNumber} onChange={set('reraNumber')} required minLength={5} placeholder="P51800012345" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Price min (₹ Cr)" htmlFor="p-pmin">
            <input id="p-pmin" type="number" step="0.01" min="0.01" className="input" value={f.priceMinCr} onChange={set('priceMinCr')} required />
          </Field>
          <Field label="Price max (₹ Cr)" htmlFor="p-pmax">
            <input id="p-pmax" type="number" step="0.01" min="0.01" className="input" value={f.priceMaxCr} onChange={set('priceMaxCr')} required />
          </Field>
        </div>
      </fieldset>

      <fieldset className="grid gap-4 md:grid-cols-2">
        <legend className="label-caps mb-3 text-gold-deep">Location</legend>
        <Field label="Locality" htmlFor="p-loc">
          <input id="p-loc" className="input" value={f.location} onChange={set('location')} required placeholder="Worli" />
        </Field>
        <Field label="Full Address" htmlFor="p-addr">
          <input id="p-addr" className="input" value={f.address} onChange={set('address')} required minLength={5} />
        </Field>
        <Field label="Map pin — latitude" htmlFor="p-lat">
          <input id="p-lat" type="number" step="any" className="input" value={f.latitude} onChange={set('latitude')} placeholder="19.0176" />
        </Field>
        <Field label="Map pin — longitude" htmlFor="p-lng">
          <input id="p-lng" type="number" step="any" className="input" value={f.longitude} onChange={set('longitude')} placeholder="72.8162" />
        </Field>
      </fieldset>

      <fieldset className="grid gap-4 md:grid-cols-4">
        <legend className="label-caps mb-3 text-gold-deep">Specifications</legend>
        <Field label="Size min (sq.ft)" htmlFor="p-smin">
          <input id="p-smin" type="number" min={1} className="input" value={f.sizeMinSqft || ''} onChange={set('sizeMinSqft')} required />
        </Field>
        <Field label="Size max (sq.ft)" htmlFor="p-smax">
          <input id="p-smax" type="number" min={1} className="input" value={f.sizeMaxSqft || ''} onChange={set('sizeMaxSqft')} required />
        </Field>
        <Field label="BHK (0 for plot/office)" htmlFor="p-bhk">
          <input id="p-bhk" type="number" min={0} max={10} className="input" value={f.bhk} onChange={set('bhk')} required />
        </Field>
        <Field label="Bathrooms" htmlFor="p-bath">
          <input id="p-bath" type="number" min={0} max={12} className="input" value={f.bathrooms} onChange={set('bathrooms')} required />
        </Field>
        <Field label="Floor" htmlFor="p-floor">
          <input id="p-floor" className="input" value={f.floor} onChange={set('floor')} placeholder="28th – 52nd" />
        </Field>
        <Field label="Facing" htmlFor="p-facing">
          <input id="p-facing" className="input" value={f.facing} onChange={set('facing')} placeholder="West (Sea)" />
        </Field>
        <Field label="Parking slots" htmlFor="p-park">
          <input id="p-park" type="number" min={0} max={10} className="input" value={f.parking} onChange={set('parking')} required />
        </Field>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="label-caps mb-3 text-gold-deep">Content &amp; Media</legend>
        <Field label="Amenities (comma separated)" htmlFor="p-amen">
          <input id="p-amen" className="input" value={f.amenities} onChange={set('amenities')} placeholder="Infinity Pool, Concierge, Private Sky Deck" />
        </Field>
        <Field label="Description" htmlFor="p-desc">
          <textarea id="p-desc" className="input min-h-[110px]" value={f.description} onChange={set('description')} required minLength={10} />
        </Field>
        <Field label="Image URLs (one per line; first is the cover)" htmlFor="p-imgs">
          <textarea id="p-imgs" className="input min-h-[80px] font-mono text-xs" value={f.imageUrls} onChange={set('imageUrls')} />
        </Field>
        <Field label="Upload photos (JPG, PNG, WEBP · max 5 MB each)" htmlFor="p-files">
          <input id="p-files" ref={files} type="file" accept="image/jpeg,image/png,image/webp" multiple className="input file:mr-3 file:rounded file:border-0 file:bg-navy file:px-3 file:py-1 file:text-white" />
        </Field>
        <div className="flex flex-wrap gap-6">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="accent-navy" checked={!!f.published} onChange={(e) => setF((s) => ({ ...s, published: e.target.checked }))} /> Published (visible on website)
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="accent-navy" checked={!!f.featured} onChange={(e) => setF((s) => ({ ...s, featured: e.target.checked }))} /> Featured on home page
          </label>
        </div>
      </fieldset>

      {error && <Alert>{error}</Alert>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-ghost" onClick={onDone}>
          Cancel
        </button>
        <button className="btn-primary" disabled={busy}>
          {busy ? 'Saving…' : initial ? 'Save Changes' : 'Create Property'}
        </button>
      </div>
    </form>
  );
}

export default function AdminProperties() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState({ q: '', type: '', status: '', published: '' });
  const [editing, setEditing] = useState<Property | null | 'new'>(null);
  const list = useQuery({
    queryKey: ['admin-properties', filter],
    queryFn: () => api.admin.properties.list({ ...filter, type: (filter.type || undefined) as PropertyType | undefined, status: (filter.status || undefined) as PropertyStatus | undefined, pageSize: 50 }),
    placeholderData: keepPreviousData,
  });
  const publish = useMutation({
    mutationFn: (p: Property) => api.admin.properties.setPublished(p.id, !p.published),
    onSettled: () => qc.invalidateQueries({ queryKey: ['admin-properties'] }),
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.admin.properties.remove(id),
    onSettled: () => qc.invalidateQueries({ queryKey: ['admin-properties'] }),
  });

  return (
    <>
      <PageHeader
        eyebrow="Portfolio Asset Controls"
        title="Properties Management"
        actions={
          <button className="btn-primary" onClick={() => setEditing('new')}>
            <Icon name="add" className="text-[18px]" /> Add New Property
          </button>
        }
      >
        Create, edit and publish listings. Every listing must carry its MahaRERA registration number.
      </PageHeader>

      <div className="card mb-6 grid gap-3 p-4 md:grid-cols-4">
        <input aria-label="Search properties" className="input" placeholder="Search title, locality, RERA…" value={filter.q} onChange={(e) => setFilter((f) => ({ ...f, q: e.target.value }))} />
        <select aria-label="Filter by type" className="input" value={filter.type} onChange={(e) => setFilter((f) => ({ ...f, type: e.target.value }))}>
          <option value="">All asset types</option>
          {PROPERTY_TYPES.map((t) => (
            <option key={t} value={t}>
              {PROPERTY_TYPE_LABEL[t]}
            </option>
          ))}
        </select>
        <select aria-label="Filter by status" className="input" value={filter.status} onChange={(e) => setFilter((f) => ({ ...f, status: e.target.value }))}>
          <option value="">All statuses</option>
          {PROPERTY_STATUSES.map((t) => (
            <option key={t} value={t}>
              {PROPERTY_STATUS_LABEL[t]}
            </option>
          ))}
        </select>
        <select aria-label="Filter by visibility" className="input" value={filter.published} onChange={(e) => setFilter((f) => ({ ...f, published: e.target.value }))}>
          <option value="">Published &amp; drafts</option>
          <option value="true">Published only</option>
          <option value="false">Drafts only</option>
        </select>
      </div>

      {remove.isError && <Alert>{errorMessage(remove.error)}</Alert>}
      <div className="card overflow-x-auto">
        {list.isLoading ? (
          <Spinner />
        ) : list.isError ? (
          <div className="p-4">
            <Alert>{errorMessage(list.error)}</Alert>
          </div>
        ) : !list.data!.items.length ? (
          <EmptyState icon="domain_add" title="No properties found" />
        ) : (
          <table className="w-full min-w-[960px]">
            <thead className="bg-surface-low">
              <tr>
                <th className="admin-th">Property</th>
                <th className="admin-th">Type / Status</th>
                <th className="admin-th">Price</th>
                <th className="admin-th">Area</th>
                <th className="admin-th">MahaRERA</th>
                <th className="admin-th">Views</th>
                <th className="admin-th">Published</th>
                <th className="admin-th text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hair">
              {list.data!.items.map((p) => (
                <tr key={p.id} className="hover:bg-surface/60">
                  <td className="admin-td">
                    <div className="flex items-center gap-3">
                      {p.coverImage ? <img src={p.coverImage} alt="" className="h-12 w-16 rounded-md object-cover" /> : <div className="h-12 w-16 rounded-md bg-surface-mid" />}
                      <div>
                        <p className="font-semibold text-navy">{p.title}</p>
                        <p className="text-xs text-slate-aurelia">{p.location}</p>
                      </div>
                    </div>
                  </td>
                  <td className="admin-td">
                    <p>{PROPERTY_TYPE_LABEL[p.type]}</p>
                    <p className="text-xs text-slate-aurelia">{PROPERTY_STATUS_LABEL[p.status]}</p>
                  </td>
                  <td className="admin-td whitespace-nowrap font-semibold text-navy">{formatPriceRange(p.priceMinLakh, p.priceMaxLakh)}</td>
                  <td className="admin-td whitespace-nowrap">{formatSqftRange(p.sizeMinSqft, p.sizeMaxSqft)}</td>
                  <td className="admin-td font-mono text-xs">{p.reraNumber}</td>
                  <td className="admin-td">{p.viewCount}</td>
                  <td className="admin-td">
                    <button
                      role="switch"
                      aria-checked={p.published}
                      aria-label={`Published: ${p.title}`}
                      onClick={() => publish.mutate(p)}
                      className={`relative h-6 w-11 rounded-full transition ${p.published ? 'bg-emerald-500' : 'bg-navy/20'}`}
                    >
                      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${p.published ? 'left-[22px]' : 'left-0.5'}`} />
                    </button>
                  </td>
                  <td className="admin-td text-right">
                    <button className="btn-ghost btn-sm" onClick={() => setEditing(p)} aria-label={`Edit ${p.title}`}>
                      <Icon name="edit" className="text-[18px]" />
                    </button>
                    <button
                      className="btn-ghost btn-sm text-red-600"
                      aria-label={`Delete ${p.title}`}
                      onClick={() => {
                        if (confirm(`Delete "${p.title}"? This removes its images, shortlists and visits.`)) remove.mutate(p.id);
                      }}
                    >
                      <Icon name="delete" className="text-[18px]" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Add New Property' : 'Edit Property'} wide>
        {editing !== null && <PropertyForm initial={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
      </Modal>
    </>
  );
}
