import { Icon } from './ui';

const KEY = import.meta.env.VITE_GOOGLE_MAPS_KEY as string | undefined;

interface Props {
  lat?: number | null;
  lng?: number | null;
  query: string;
  title: string;
  className?: string;
}

/** Google Maps embed when VITE_GOOGLE_MAPS_KEY is set; otherwise a styled placeholder with a link. */
export function MapEmbed({ lat, lng, query, title, className = '' }: Props) {
  const q = lat != null && lng != null ? `${lat},${lng}` : query;
  const link = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
  if (KEY) {
    return (
      <iframe
        title={title}
        className={`h-full min-h-[280px] w-full rounded-2xl border-0 ${className}`}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        src={`https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(KEY)}&q=${encodeURIComponent(q)}`}
      />
    );
  }
  return (
    <div
      className={`relative flex min-h-[280px] flex-col items-center justify-center gap-3 overflow-hidden rounded-2xl border border-hair bg-surface-low text-center ${className}`}
      data-testid="map-placeholder"
    >
      <div
        className="absolute inset-0 opacity-60"
        style={{
          backgroundImage:
            'linear-gradient(rgba(15,42,68,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(15,42,68,0.06) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      />
      <span className="relative grid h-12 w-12 place-items-center rounded-full bg-navy text-gold shadow-float">
        <Icon name="location_on" fill />
      </span>
      <p className="relative max-w-xs px-4 text-sm text-navy">{query}</p>
      <a href={link} target="_blank" rel="noreferrer" className="btn-outline btn-sm relative bg-white">
        Open in Google Maps <Icon name="open_in_new" className="text-[16px]" />
      </a>
      <p className="relative text-[11px] text-slate-aurelia">Interactive map appears once a Google Maps key is configured.</p>
    </div>
  );
}
