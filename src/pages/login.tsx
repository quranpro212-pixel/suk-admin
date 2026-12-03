import { ArrowLeft, Lock, Smartphone } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { LogoMark } from '@/components/logo';
import { CodeInput } from '@/components/two-factor';
import { Alert, TextInput } from '@/components/ui';
import { useAdminAuth } from '@/lib/auth';
import { ApiError, errorMessage } from '@/lib/errors';

export function LoginPage() {
  const { status, login } = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // Second step: the password was accepted and the account has 2FA on.
  const [needsCode, setNeedsCode] = useState(false);
  const [useRecovery, setUseRecovery] = useState(false);
  const [otp, setOtp] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (status === 'authenticated') return <Navigate to={from} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login({ email, password, otp: needsCode ? otp.trim() : undefined });
      navigate(from.startsWith('/') && !from.startsWith('//') ? from : '/', { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'TOTP_REQUIRED') {
        setNeedsCode(true);
      } else {
        setError(errorMessage(err, 'Sign in failed.'));
        if (err instanceof ApiError && err.code === 'TOTP_INVALID') setOtp('');
      }
      setBusy(false);
    }
  };

  const back = () => {
    setNeedsCode(false);
    setUseRecovery(false);
    setOtp('');
    setPassword('');
    setError(null);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#360714]">
      <div className="w-full max-w-sm bg-white rounded-xl shadow-xl overflow-hidden">
        <div className="px-6 py-5 bg-[#420818] border-b-2 border-amber-400">
          <p className="text-lg font-extrabold text-amber-300 flex items-center gap-2.5">
            <LogoMark size={34} title={null} />
            <span>
              SUK <span className="text-[#F5E6C8] font-semibold">Admin Console</span>
            </span>
          </p>
          <p className="text-xs text-[#DFC99B] mt-1.5 flex items-center gap-1">
            <Lock className="w-3 h-3" aria-hidden="true" /> Authorised staff only. All actions are audited.
          </p>
        </div>
        <form onSubmit={submit} className="p-6 space-y-4">
          {error && <Alert>{error}</Alert>}
          {!needsCode ? (
            <>
              <TextInput label="Email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
              <TextInput label="Password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </>
          ) : (
            <>
              <p className="text-sm text-slate-700 flex items-start gap-2">
                <Smartphone className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
                {useRecovery ? 'Enter one of your saved recovery codes. Each code works once.' : 'Open your authenticator app and enter the 6-digit code for SUK Admin.'}
              </p>
              {useRecovery ? (
                <TextInput label="Recovery code" autoComplete="off" autoFocus required placeholder="xxxx-xxxx-xxxx" value={otp} onChange={(e) => setOtp(e.target.value)} className="font-mono" />
              ) : (
                <CodeInput value={otp} onChange={setOtp} autoFocus />
              )}
              <div className="flex items-center justify-between text-xs">
                <button type="button" onClick={back} className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800 cursor-pointer">
                  <ArrowLeft className="w-3.5 h-3.5" /> Back
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUseRecovery((v) => !v);
                    setOtp('');
                    setError(null);
                  }}
                  className="font-semibold text-emerald-700 hover:underline cursor-pointer"
                >
                  {useRecovery ? 'Use authenticator code' : 'Use a recovery code'}
                </button>
              </div>
            </>
          )}
          <button
            type="submit"
            disabled={busy || status === 'loading'}
            className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg disabled:opacity-50 cursor-pointer"
          >
            {busy ? 'Signing in…' : needsCode ? 'Verify and sign in' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  );
}
