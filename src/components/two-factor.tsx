import { Check, Copy, Download, KeyRound, Smartphone } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import type { TwoFactorEnabledDto, TwoFactorSetupDto } from '@/shared';
import { api } from '@/lib/api';
import { ApiError, errorMessage } from '@/lib/errors';
import { Alert, Spinner, TextInput } from './ui';

/** Six-digit code box: numeric keyboard on phones, one-time-code autofill on iOS/Android. */
export function CodeInput({ value, onChange, error, label = 'Authenticator code', autoFocus }: { value: string; onChange: (v: string) => void; error?: string; label?: string; autoFocus?: boolean }) {
  return (
    <TextInput
      label={label}
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern="\d{6}"
      maxLength={7}
      placeholder="123 456"
      required
      autoFocus={autoFocus}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/[^\d ]/g, ''))}
      error={error}
      className="font-mono tracking-[0.3em] text-lg"
    />
  );
}

/** Shows freshly issued recovery codes once, with copy and download. */
export function RecoveryCodes({ codes, onDone, doneLabel = 'I’ve saved my codes' }: { codes: string[]; onDone: () => void; doneLabel?: string }) {
  const [saved, setSaved] = useState(false);
  const text = `SUK Admin recovery codes\nEach code works once. Keep them somewhere safe and offline.\n\n${codes.join('\n')}\n`;
  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setSaved(true);
    toast.success('Recovery codes copied');
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'suk-admin-recovery-codes.txt' });
    a.click();
    URL.revokeObjectURL(url);
    setSaved(true);
  };
  return (
    <div className="space-y-4">
      <Alert tone="warning">
        Save these recovery codes now. If you lose your phone, each one lets you sign in once. They won’t be shown again.
      </Alert>
      <ol className="grid grid-cols-2 gap-2 p-4 bg-slate-50 border border-slate-200 rounded-lg font-mono text-sm text-slate-900" aria-label="Recovery codes">
        {codes.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={copy} className="h-9 px-3 border border-slate-200 rounded-lg text-sm font-medium inline-flex items-center gap-1.5 hover:bg-slate-50 cursor-pointer">
          <Copy className="w-4 h-4" /> Copy
        </button>
        <button type="button" onClick={download} className="h-9 px-3 border border-slate-200 rounded-lg text-sm font-medium inline-flex items-center gap-1.5 hover:bg-slate-50 cursor-pointer">
          <Download className="w-4 h-4" /> Download .txt
        </button>
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} className="w-4 h-4 accent-emerald-600" />
        I’ve stored these codes somewhere safe
      </label>
      <button
        type="button"
        disabled={!saved}
        onClick={onDone}
        className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg disabled:opacity-50 cursor-pointer"
      >
        {doneLabel}
      </button>
    </div>
  );
}

/**
 * Enrolment: get a secret + QR, the admin scans it and confirms with a first code, then
 * receives recovery codes. Calls onComplete once the codes are acknowledged.
 */
export function TwoFactorEnrolment({ onComplete }: { onComplete: () => void | Promise<void> }) {
  const [setup, setSetup] = useState<TwoFactorSetupDto | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [codes, setCodes] = useState<string[] | null>(null);
  const started = useRef(false);

  useEffect(() => {
    // StrictMode mounts twice in dev; a second call would replace the secret behind the QR.
    if (started.current) return;
    started.current = true;
    api<TwoFactorSetupDto>('/admin/auth/2fa/setup', { method: 'POST' })
      .then(setSetup)
      .catch((err) => setLoadError(errorMessage(err)));
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      const res = await api<TwoFactorEnabledDto>('/admin/auth/2fa/enable', { method: 'POST', body: { code: code.replace(/\s/g, '') } });
      setCodes(res.recoveryCodes);
    } catch (err) {
      setError(err instanceof ApiError ? (err.field('code') ?? err.message) : errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (codes) return <RecoveryCodes codes={codes} onDone={() => void onComplete()} doneLabel="Finish setup" />;
  if (loadError) return <Alert>{loadError}</Alert>;
  if (!setup) {
    return (
      <div className="py-10 flex justify-center text-slate-400">
        <Spinner className="w-5 h-5" />
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <ol className="space-y-4 text-sm text-slate-700">
        <li className="flex gap-3">
          <Smartphone className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            Install an authenticator app on your phone: <strong>Google Authenticator</strong>, <strong>Microsoft Authenticator</strong> or <strong>Authy</strong>.
          </span>
        </li>
        <li className="flex gap-3">
          <KeyRound className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
          <span>In the app, add an account and scan this QR code.</span>
        </li>
      </ol>
      <div className="flex flex-col sm:flex-row items-center gap-5">
        <img src={setup.qrDataUrl} alt="QR code for your authenticator app" width={180} height={180} className="border border-slate-200 rounded-lg p-1 bg-white" />
        <div className="text-xs text-slate-600 space-y-1.5 min-w-0">
          <p>Can’t scan? Enter this key manually (time-based):</p>
          <p className="font-mono text-sm text-slate-900 break-all select-all bg-slate-50 border border-slate-200 rounded px-2 py-1.5">{setup.secret}</p>
          <p className="text-slate-500">Account: SUK Admin</p>
        </div>
      </div>
      <CodeInput value={code} onChange={setCode} error={error} label="Enter the 6-digit code the app shows" />
      <button type="submit" disabled={busy || code.replace(/\s/g, '').length !== 6} className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg disabled:opacity-50 cursor-pointer inline-flex items-center justify-center gap-2">
        <Check className="w-4 h-4" /> {busy ? 'Checking…' : 'Turn on two-factor authentication'}
      </button>
    </form>
  );
}
