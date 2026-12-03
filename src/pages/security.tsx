import { ShieldCheck, ShieldOff } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import type { TwoFactorEnabledDto } from '@/shared';
import { PageHeader } from '@/components/admin-ui';
import { CodeInput, RecoveryCodes, TwoFactorEnrolment } from '@/components/two-factor';
import { Alert, Modal, TextInput } from '@/components/ui';
import { api } from '@/lib/api';
import { useAdminAuth } from '@/lib/auth';
import { ApiError, errorMessage } from '@/lib/errors';

const card = 'bg-white border border-slate-200 rounded-xl p-6';

/** The signed-in admin's own sign-in security: authenticator app and recovery codes. */
export function SecurityPage() {
  const { admin, reloadAdmin } = useAdminAuth();
  const [enrolling, setEnrolling] = useState(false);
  const [regenOpen, setRegenOpen] = useState(false);
  const [disableOpen, setDisableOpen] = useState(false);
  const [newCodes, setNewCodes] = useState<string[] | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  if (!admin) return null;
  const on = admin.twoFactorEnabled;
  const left = admin.recoveryCodesLeft ?? 0;

  const reset = () => {
    setCode('');
    setPassword('');
    setError(undefined);
  };

  const regenerate = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      const res = await api<TwoFactorEnabledDto>('/admin/auth/2fa/recovery-codes', { method: 'POST', body: { code: code.replace(/\s/g, '') } });
      setNewCodes(res.recoveryCodes);
      setRegenOpen(false);
      reset();
    } catch (err) {
      setError(err instanceof ApiError ? (err.field('code') ?? err.message) : errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const disable = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      await api('/admin/auth/2fa/disable', { method: 'POST', body: { code: code.replace(/\s/g, ''), password } });
      toast.success('Two-factor authentication turned off');
      setDisableOpen(false);
      reset();
      await reloadAdmin();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="My security" description="Protect your admin account with a code from your phone in addition to your password." />

      <div className="max-w-2xl space-y-6">
        {newCodes && (
          <section className={card}>
            <h2 className="text-sm font-bold text-slate-900 mb-4">Your new recovery codes</h2>
            <RecoveryCodes
              codes={newCodes}
              onDone={async () => {
                setNewCodes(null);
                await reloadAdmin();
              }}
              doneLabel="Done"
            />
          </section>
        )}

        <section className={card} aria-labelledby="tfa-heading">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              {on ? (
                <ShieldCheck className="w-6 h-6 text-emerald-600 shrink-0" aria-hidden="true" />
              ) : (
                <ShieldOff className="w-6 h-6 text-amber-600 shrink-0" aria-hidden="true" />
              )}
              <div>
                <h2 id="tfa-heading" className="text-sm font-bold text-slate-900">
                  Two-factor authentication
                </h2>
                <p className="text-sm text-slate-600 mt-0.5">
                  {on
                    ? 'On. You’ll be asked for a code from your authenticator app when you sign in.'
                    : 'Off. Anyone with your password can sign in as you.'}
                </p>
              </div>
            </div>
            <span
              className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-xs font-semibold ${
                on ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              {on ? 'Enabled' : 'Not set up'}
            </span>
          </div>

          {!on && !enrolling && (
            <button type="button" onClick={() => setEnrolling(true)} className="mt-5 h-10 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg cursor-pointer">
              Set up authenticator app
            </button>
          )}
          {!on && enrolling && (
            <div className="mt-6 pt-6 border-t border-slate-100">
              <TwoFactorEnrolment
                onComplete={async () => {
                  setEnrolling(false);
                  await reloadAdmin();
                  toast.success('Two-factor authentication is on');
                }}
              />
            </div>
          )}

          {on && (
            <div className="mt-5 pt-5 border-t border-slate-100 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Recovery codes</p>
                  <p className={`text-xs ${left <= 2 ? 'text-amber-800 font-semibold' : 'text-slate-500'}`}>
                    {left} of 10 unused{left <= 2 ? ': generate new ones soon' : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    reset();
                    setRegenOpen(true);
                  }}
                  className="h-9 px-3 border border-slate-200 rounded-lg text-sm font-medium hover:bg-slate-50 cursor-pointer"
                >
                  Generate new codes
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Turn off</p>
                  <p className="text-xs text-slate-500">Not recommended. Unavailable when 2FA is required for all staff.</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    reset();
                    setDisableOpen(true);
                  }}
                  className="h-9 px-3 border border-red-200 text-red-700 rounded-lg text-sm font-medium hover:bg-red-50 cursor-pointer"
                >
                  Turn off 2FA
                </button>
              </div>
            </div>
          )}
        </section>

        <Alert tone="info">Lost your phone and your recovery codes? Ask a super admin to reset your two-factor authentication from Admin accounts.</Alert>
      </div>

      {regenOpen && (
        <Modal title="Generate new recovery codes" onClose={() => setRegenOpen(false)}>
          <form onSubmit={regenerate} className="space-y-4">
            <p className="text-sm text-slate-600">Your old recovery codes stop working as soon as new ones are made.</p>
            <CodeInput value={code} onChange={setCode} error={error} autoFocus />
            <button type="submit" disabled={busy} className="w-full h-10 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg disabled:opacity-50 cursor-pointer">
              Generate codes
            </button>
          </form>
        </Modal>
      )}

      {disableOpen && (
        <Modal title="Turn off two-factor authentication" onClose={() => setDisableOpen(false)}>
          <form onSubmit={disable} className="space-y-4">
            {error && <Alert>{error}</Alert>}
            <TextInput label="Password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            <CodeInput value={code} onChange={setCode} />
            <button type="submit" disabled={busy} className="w-full h-10 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-lg disabled:opacity-50 cursor-pointer">
              Turn off
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
