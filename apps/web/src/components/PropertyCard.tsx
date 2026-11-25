import { Link } from 'react-router-dom';
import { formatPriceRange, formatSqftRange, PROPERTY_STATUS_LABEL, PROPERTY_TYPE_LABEL, type Property, type PublicProperty } from '@aurelia/shared';
import { Icon, ReraTag } from './ui';

interface Props {
  property: PublicProperty | Property;
  /** Anonymous visitors see limited info and a login prompt. */
  locked?: boolean;
  onToggleShortlist?: (p: Property) => void;
}

function isFull(p: PublicProperty | Property): p is Property {
  return 'bhk' in p;
}

export function PropertyCard({ property: p, locked = false, onToggleShortlist }: Props) {
  const full = isFull(p) ? p : null;
  return (
    <article className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-float" data-testid="property-card">
      <div className="relative aspect-[16/10] overflow-hidden bg-surface-mid">
        {p.coverImage ? (
          <img src={p.coverImage} alt={p.title} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
        ) : (
          <div className="grid h-full place-items-center text-slate-aurelia">
            <Icon name="photo" className="text-4xl" />
          </div>
        )}
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span className="badge-navy">{PROPERTY_TYPE_LABEL[p.type]}</span>
          <span className="badge-gold bg-white/90">{PROPERTY_STATUS_LABEL[p.status]}</span>
        </div>
        {full && onToggleShortlist && (
          <button
            onClick={() => onToggleShortlist(full)}
            aria-label={full.shortlisted ? 'Remove from shortlist' : 'Add to shortlist'}
            aria-pressed={!!full.shortlisted}
            className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white/90 text-navy shadow-card hover:bg-white"
          >
            <Icon name="favorite" fill={!!full.shortlisted} className={full.shortlisted ? 'text-red-500' : ''} />
          </button>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div>
          <h3 className="text-xl leading-tight">{p.title}</h3>
          <p className="mt-1 flex items-center gap-1 text-sm text-slate-aurelia">
            <Icon name="location_on" className="text-[16px]" />
            {p.location}, Mumbai{p.location === 'Alibaug' ? ' Region' : ''}
          </p>
        </div>
        <div className="grid grid-cols-2 divide-x divide-navy/10 rounded-lg bg-surface-low px-3 py-2.5 text-sm">
          <div>
            <p className="text-[11px] text-slate-aurelia">Price Range</p>
            <p className="font-semibold text-navy">{formatPriceRange(p.priceMinLakh, p.priceMaxLakh)}</p>
          </div>
          <div className="pl-3">
            <p className="text-[11px] text-slate-aurelia">{full && full.bhk > 0 ? `${full.bhk} BHK · Area` : 'Carpet Area'}</p>
            <p className="font-semibold text-navy">{formatSqftRange(p.sizeMinSqft, p.sizeMaxSqft)}</p>
          </div>
        </div>
        <ReraTag number={p.reraNumber} className="self-start" />
        <div className="mt-auto pt-1">
          {locked ? (
            <Link to={`/login?next=${encodeURIComponent(`/properties/${p.slug}`)}`} className="btn-primary w-full">
              <Icon name="lock" className="text-[18px]" /> Login to view full details
            </Link>
          ) : (
            <Link to={`/properties/${p.slug}`} className="btn-outline w-full">
              View dossier <Icon name="arrow_forward" className="text-[18px]" />
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
