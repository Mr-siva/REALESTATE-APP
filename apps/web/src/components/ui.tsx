import type { ReactNode } from 'react';
import { ApiError } from '@aurelia/shared';

export function Icon({ name, className = '', fill = false }: { name: string; className?: string; fill?: boolean }) {
  return (
    <span aria-hidden="true" className={`material-symbols-outlined ${fill ? 'icon-fill' : ''} ${className}`}>
      {name}
    </span>
  );
}

export function Logo({ dark = false, compact = false }: { dark?: boolean; compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-lg bg-gradient-to-br from-gold-soft to-gold text-navy">
        <Icon name="apartment" className="text-[20px]" />
      </span>
      {!compact && (
        <span className="leading-none">
          <span className={`block font-display text-xl ${dark ? 'text-white' : 'text-navy'}`}>Aurelia</span>
          <span className={`block text-[10px] font-semibold tracking-[0.2em] ${dark ? 'text-gold' : 'text-gold-deep'}`}>DEVELOPERS</span>
        </span>
      )}
    </span>
  );
}

export function ReraTag({ number, className = '' }: { number: string; className?: string }) {
  return (
    <span className={`rera-tag ${className}`} title="MahaRERA registration number">
      <Icon name="verified_user" className="text-[14px] text-emerald-aurelia" />
      MahaRERA: {number}
    </span>
  );
}

export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-2 py-12 text-sm text-slate-aurelia">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-gold border-t-transparent" />
      {label}
    </div>
  );
}

export function EmptyState({ icon = 'inbox', title, children }: { icon?: string; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 py-14 text-center">
      <Icon name={icon} className="text-4xl text-gold" />
      <p className="font-display text-xl text-navy">{title}</p>
      {children && <div className="max-w-md text-sm text-slate-aurelia">{children}</div>}
    </div>
  );
}

export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    const details = Array.isArray(e.details) ? (e.details as { message: string }[]).map((d) => d.message).join(', ') : '';
    return details ? `${e.message}: ${details}` : e.message;
  }
  return e instanceof Error ? e.message : 'Something went wrong';
}

export function Alert({ kind = 'error', children }: { kind?: 'error' | 'success' | 'info'; children: ReactNode }) {
  const cls =
    kind === 'error'
      ? 'border-red-200 bg-red-50 text-red-800'
      : kind === 'success'
        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
        : 'border-navy/10 bg-surface-low text-navy';
  return (
    <div role={kind === 'error' ? 'alert' : 'status'} className={`rounded-lg border px-4 py-3 text-sm ${cls}`}>
      {children}
    </div>
  );
}

export function Field({ label, htmlFor, children, hint }: { label: string; htmlFor: string; children: ReactNode; hint?: string }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="field-label">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-slate-aurelia">{hint}</p>}
    </div>
  );
}

export function SectionHeading({ eyebrow, title, children, center = false }: { eyebrow: string; title: string; children?: ReactNode; center?: boolean }) {
  return (
    <div className={center ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl'}>
      <p className="label-caps text-gold-deep">{eyebrow}</p>
      <h2 className="mt-2 text-3xl md:text-4xl">{title}</h2>
      {children && <p className="mt-3 text-slate-aurelia">{children}</p>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide = false }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-navy-deep/50 p-4 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`card my-8 w-full ${wide ? 'max-w-4xl' : 'max-w-lg'} p-6 shadow-float`}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-2xl">{title}</h3>
          <button className="btn-ghost btn-sm" onClick={onClose} aria-label="Close">
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
