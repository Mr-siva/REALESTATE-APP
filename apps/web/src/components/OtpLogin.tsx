import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { User } from '@aurelia/shared';
import { api } from '../lib/api';
import { Alert, errorMessage, Field, Icon } from './ui';

type Tab = 'phone' | 'email' | 'signup';

interface Props {
  onSuccess: (user: User) => void;
  /** Admin login: email only, no sign-up. */
  adminMode?: boolean;
}

export function OtpLogin({ onSuccess, adminMode = false }: Props) {
  const [tab, setTab] = useState<Tab>(adminMode ? 'email' : 'phone');
  const [step, setStep] = useState<'target' | 'code'>('target');
  const [target, setTarget] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [privacy, setPrivacy] = useState(false);
  const [whatsapp, setWhatsapp] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState(0);

  const channel = tab === 'email' ? 'email' : 'phone';
  const needsSignup = !adminMode && (tab === 'signup' || isNew);

  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((l) => l - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  function switchTab(t: Tab) {
    setTab(t);
    setStep('target');
    setTarget('');
    setCode('');
    setError(null);
    setIsNew(false);
    setDevCode(null);
  }

  async function sendCode(e?: FormEvent) {
    e?.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const r = (await api.auth.requestOtp({ channel, target })) as Awaited<ReturnType<typeof api.auth.requestOtp>> & { devCode?: string };
      if (adminMode && r.isNewUser) {
        setError('No staff account exists for this email.');
        return;
      }
      setIsNew(r.isNewUser);
      setDevCode(r.devCode ?? null);
      setStep('code');
      setLeft(30);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (needsSignup && !privacy) {
      setError('Please accept the privacy policy to create your account.');
      return;
    }
    setBusy(true);
    try {
      const r = await api.auth.verifyOtp({
        channel,
        target,
        code,
        ...(needsSignup ? { name, city: city || undefined, consentPrivacy: privacy, consentWhatsapp: whatsapp } : {}),
      });
      onSuccess(r.user);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {!adminMode && (
        <div role="tablist" aria-label="Sign-in method" className="mb-6 grid grid-cols-3 gap-1 rounded-xl bg-surface-low p-1">
          {(
            [
              ['phone', 'Phone OTP'],
              ['email', 'Email'],
              ['signup', 'Sign Up'],
            ] as const
          ).map(([t, label]) => (
            <button
              key={t}
              role="tab"
              type="button"
              aria-selected={tab === t}
              onClick={() => switchTab(t)}
              className={`rounded-lg py-2.5 text-sm font-medium transition ${tab === t ? 'bg-navy text-white shadow' : 'text-slate-aurelia hover:text-navy'}`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {step === 'target' ? (
        <form onSubmit={sendCode} className="space-y-4">
          {tab === 'signup' && (
            <p className="text-sm text-slate-aurelia">Create your client account with your mobile number. We&apos;ll verify it with a one-time code.</p>
          )}
          {channel === 'phone' ? (
            <Field label="Mobile Number" htmlFor="otp-target">
              <div className="flex gap-2">
                <span className="grid place-items-center rounded-lg bg-surface-low px-4 text-sm text-navy">+91</span>
                <input
                  id="otp-target"
                  className="input"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  placeholder="98765 43210"
                  value={target}
                  onChange={(e) => setTarget(e.target.value.replace(/[^\d]/g, '').slice(0, 10))}
                  required
                  pattern="\d{10}"
                  title="10-digit mobile number"
                />
              </div>
            </Field>
          ) : (
            <Field label={adminMode ? 'Staff Email' : 'Email Address'} htmlFor="otp-target">
              <input id="otp-target" type="email" className="input" autoComplete="email" placeholder="name@example.com" value={target} onChange={(e) => setTarget(e.target.value)} required />
            </Field>
          )}
          {error && <Alert>{error}</Alert>}
          <button className="btn-primary w-full" disabled={busy}>
            {busy ? 'Sending…' : 'Send OTP'} <Icon name="arrow_forward" className="text-[18px]" />
          </button>
        </form>
      ) : (
        <form onSubmit={verify} className="space-y-4">
          <p className="text-sm text-slate-aurelia">
            Enter the 6-digit code sent to <span className="font-semibold text-navy">{channel === 'phone' ? `+91 ${target}` : target}</span>.{' '}
            <button type="button" className="font-semibold text-gold-deep underline" onClick={() => switchTab(tab)}>
              Change
            </button>
          </p>
          {devCode && (
            <Alert kind="info">
              <Icon name="developer_mode" className="mr-1 align-middle text-[16px]" /> Development mode — your code is <b>{devCode}</b> (also printed in the API log).
            </Alert>
          )}
          <Field label="One-Time Password" htmlFor="otp-code">
            <input
              id="otp-code"
              className="input text-center text-2xl tracking-[0.6em]"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              required
              pattern="\d{6}"
              autoFocus
            />
          </Field>
          {needsSignup && (
            <div className="space-y-4 rounded-xl border border-gold/30 bg-gold-wash/50 p-4">
              <p className="label-caps text-gold-deep">New client — complete your profile</p>
              <Field label="Full Name" htmlFor="su-name">
                <input id="su-name" className="input" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} autoComplete="name" />
              </Field>
              <Field label="City (optional)" htmlFor="su-city">
                <input id="su-city" className="input" value={city} onChange={(e) => setCity(e.target.value)} autoComplete="address-level2" />
              </Field>
              <label className="flex items-start gap-2 text-sm text-ink">
                <input type="checkbox" className="mt-0.5 accent-navy" checked={privacy} onChange={(e) => setPrivacy(e.target.checked)} />
                <span>
                  I accept the{' '}
                  <Link to="/privacy" target="_blank" className="font-semibold text-navy underline">
                    privacy policy
                  </Link>{' '}
                  <span className="text-red-600">*</span>
                </span>
              </label>
              {channel === 'phone' && (
                <label className="flex items-start gap-2 text-sm text-ink">
                  <input type="checkbox" className="mt-0.5 accent-whatsapp" checked={whatsapp} onChange={(e) => setWhatsapp(e.target.checked)} />
                  <span>Send me project updates and visit confirmations on WhatsApp (optional)</span>
                </label>
              )}
            </div>
          )}
          {error && <Alert>{error}</Alert>}
          <button className="btn-primary w-full" disabled={busy || code.length !== 6}>
            {busy ? 'Verifying…' : needsSignup ? 'Create Account' : 'Verify & Sign In'}
          </button>
          <p className="text-center text-xs text-slate-aurelia">
            {left > 0 ? (
              <>Resend code in 0:{String(left).padStart(2, '0')}</>
            ) : (
              <button type="button" className="font-semibold text-navy underline" onClick={() => sendCode()} disabled={busy}>
                Resend code
              </button>
            )}
          </p>
          <p className="flex items-center justify-center gap-1 text-[11px] text-slate-aurelia">
            <Icon name="shield" className="text-[14px]" /> Aurelia staff will never ask for your OTP.
          </p>
        </form>
      )}
    </div>
  );
}
