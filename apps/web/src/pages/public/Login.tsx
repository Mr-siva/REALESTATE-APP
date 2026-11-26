import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { IMAGES } from '@srinivasa/shared';
import { useAuth } from '../../lib/auth';
import { OtpLogin } from '../../components/OtpLogin';
import { Icon, Logo } from '../../components/ui';

/** Only allow in-app relative paths (prevents open redirects such as //evil.com or /\evil.com). */
export function safeNext(next: string | null): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\')) return '/portal';
  // Reject control characters (tab/newline tricks).
  for (let i = 0; i < next.length; i++) if (next.charCodeAt(i) < 0x20) return '/portal';
  return next;
}

export default function Login() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  if (user) return <Navigate to={next} replace />;

  return (
    <div className="container-page grid items-center gap-10 py-12 lg:grid-cols-2 lg:py-16">
      <div className="relative hidden min-h-[640px] overflow-hidden rounded-2xl bg-navy-deep shadow-float lg:block">
        <img src={IMAGES.login} alt="" className="absolute inset-0 h-full w-full object-cover opacity-70" />
        <div className="absolute inset-0 bg-gradient-to-t from-navy-deep via-navy-deep/60 to-navy-deep/20" />
        <div className="relative flex h-full flex-col justify-between p-12">
          <div className="flex items-center justify-between">
            <Logo dark />
            <span className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white backdrop-blur">
              <Icon name="verified" fill className="text-[14px] text-gold" /> RERA Registered
            </span>
          </div>
          <div>
            <p className="label-caps text-gold">Private Client Portal</p>
            <h1 className="mt-3 text-4xl font-semibold leading-tight text-white">Architectural permanence, curated for generational living.</h1>
            <p className="mt-4 text-white/80">Access private portfolio briefings, bespoke floor plans, and direct advisory consultations across our flagship residences.</p>
            <div className="mt-8 flex gap-8">
              <div>
                <p className="font-display text-3xl text-gold-soft">14+</p>
                <p className="text-sm text-white/80">Landmark Towers</p>
              </div>
              <div className="border-l border-white/20 pl-8">
                <p className="font-display text-3xl text-gold-soft">4.2M</p>
                <p className="text-sm text-white/80">Sq. Ft. Delivered</p>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="card mx-auto w-full max-w-md p-8 md:p-10">
        <p className="label-caps text-gold-deep">Client Advisory Access</p>
        <h2 className="mt-2 text-4xl">Welcome Back</h2>
        <p className="mb-8 mt-2 text-sm text-slate-brand">Sign in to view full property dossiers, your shortlist and private tour schedule.</p>
        <OtpLogin
          onSuccess={(u) => {
            setUser(u);
            navigate(next, { replace: true });
          }}
        />
      </div>
    </div>
  );
}
