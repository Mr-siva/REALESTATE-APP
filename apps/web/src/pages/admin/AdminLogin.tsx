import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../lib/auth';
import { OtpLogin } from '../../components/OtpLogin';
import { Alert, Icon, Logo } from '../../components/ui';

export default function AdminLogin() {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  if (user?.role === 'ADMIN') return <Navigate to="/admin" replace />;

  return (
    <div className="grid min-h-screen place-items-center bg-navy-deep p-4">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Logo dark />
        </div>
        <div className="card p-8">
          <p className="label-caps text-gold-deep">Administrative Terminal</p>
          <h1 className="mt-2 text-3xl">Staff Sign In</h1>
          <p className="mb-6 mt-2 text-sm text-slate-brand">Restricted to authorised Srinivasa staff. All access is logged.</p>
          {(params.get('denied') || user) && (
            <div className="mb-4">
              <Alert>
                This account does not have admin access.{' '}
                {user && (
                  <button className="underline" onClick={() => logout()}>
                    Sign out
                  </button>
                )}
              </Alert>
            </div>
          )}
          <OtpLogin
            adminMode
            onSuccess={async (u) => {
              setUser(u);
              if (u.role === 'ADMIN') navigate('/admin', { replace: true });
            }}
          />
        </div>
        <p className="mt-6 flex items-center justify-center gap-2 text-xs text-white/50">
          <Icon name="lock" className="text-[14px]" /> Role checks are enforced by the API on every request.
        </p>
      </div>
    </div>
  );
}
