import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, FileText } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import type { AdminUserDto } from '@/shared';
import { api } from '@/lib/api';
import { useCan } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';
import { dateTime } from '@/lib/format';
import { ConfirmDialog } from './admin-ui';
import { Modal, Spinner } from './ui';

interface Docs {
  note: string | null;
  requestedAt: string | null;
  documents: { key: string; url: string }[];
}

function useRefreshAfterChange() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ['users'] });
    qc.invalidateQueries({ queryKey: ['user'] });
    qc.invalidateQueries({ queryKey: ['overview'] });
    qc.invalidateQueries({ queryKey: ['verifications'] });
  };
}

/** Opens the seller's private verification documents via short-lived signed links (audited). */
export function VerificationDocsButton({ sellerId }: { sellerId: string }) {
  const [open, setOpen] = useState(false);
  const docs = useMutation({ mutationFn: () => api<Docs>(`/admin/sellers/${sellerId}/verification-documents`) });
  const can = useCan();
  if (!can.moderate) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          docs.mutate();
        }}
        className="h-8 px-3 text-xs font-semibold border border-slate-200 rounded-lg bg-white hover:border-emerald-600 inline-flex items-center gap-1.5 cursor-pointer"
      >
        <FileText className="w-3.5 h-3.5" />
        Documents
      </button>
      {open && (
        <Modal title="Verification documents" onClose={() => setOpen(false)}>
          {docs.isPending ? (
            <Spinner />
          ) : docs.error ? (
            <p className="text-sm text-red-700">{errorMessage(docs.error)}</p>
          ) : (
            <div className="space-y-3 text-sm">
              <p className="text-xs text-slate-500">Submitted {dateTime(docs.data?.requestedAt)}. Links expire after 5 minutes; this access is logged.</p>
              {docs.data?.note && <p className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-slate-700">{docs.data.note}</p>}
              {docs.data?.documents.length === 0 ? (
                <p className="text-slate-500">No documents were uploaded.</p>
              ) : (
                <ul className="space-y-1.5">
                  {docs.data?.documents.map((d, i) => (
                    <li key={d.key}>
                      <a href={d.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 hover:underline">
                        Document {i + 1} ({d.key.split('.').pop()?.toUpperCase()})
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </Modal>
      )}
    </>
  );
}

export function VerifyButtons({ user }: { user: AdminUserDto }) {
  const can = useCan();
  const refresh = useRefreshAfterChange();
  const [dialog, setDialog] = useState<'approve' | 'reject' | 'revoke' | null>(null);
  if (!can.moderate || !user.sellerProfile) return null;
  const sp = user.sellerProfile;

  const decide = (verified: boolean) => async (note: string) => {
    await api(`/admin/sellers/${user.id}/verification`, { method: 'POST', body: { verified, note: note || undefined } });
    toast.success(verified ? `${sp.businessName} is now verified` : 'Verification updated');
    refresh();
  };

  return (
    <>
      {!sp.verified && (
        <button type="button" onClick={() => setDialog('approve')} className="h-8 px-3 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg cursor-pointer">
          Approve
        </button>
      )}
      {sp.verificationPending && (
        <button type="button" onClick={() => setDialog('reject')} className="h-8 px-3 text-xs font-semibold border border-red-200 text-red-700 hover:bg-red-50 rounded-lg cursor-pointer">
          Reject
        </button>
      )}
      {sp.verified && (
        <button type="button" onClick={() => setDialog('revoke')} className="h-8 px-3 text-xs font-semibold border border-red-200 text-red-700 hover:bg-red-50 rounded-lg cursor-pointer">
          Revoke badge
        </button>
      )}
      {dialog === 'approve' && (
        <ConfirmDialog
          title="Approve verification"
          message={
            <>
              Give <strong>{sp.businessName}</strong> the Verified Seller badge? The seller is notified by email.
            </>
          }
          confirmLabel="Approve"
          reasonLabel="Internal note"
          onConfirm={decide(true)}
          onClose={() => setDialog(null)}
        />
      )}
      {(dialog === 'reject' || dialog === 'revoke') && (
        <ConfirmDialog
          title={dialog === 'reject' ? 'Reject verification request' : 'Revoke verified badge'}
          message={<>The reason is emailed to {sp.businessName} so they can fix and resubmit.</>}
          confirmLabel={dialog === 'reject' ? 'Reject request' : 'Revoke badge'}
          danger
          reasonLabel="Reason shown to the seller"
          reasonRequired
          onConfirm={decide(false)}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}

export function SuspendButton({ user }: { user: AdminUserDto }) {
  const can = useCan();
  const refresh = useRefreshAfterChange();
  const [open, setOpen] = useState(false);
  const mutation = useMutation({
    mutationFn: (reason: string) =>
      api(`/admin/users/${user.id}/suspension`, { method: 'POST', body: { suspended: !user.suspended, reason: reason || undefined } }),
    onSuccess: () => {
      toast.success(user.suspended ? 'Account reinstated' : 'Account suspended and signed out everywhere');
      refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  if (!can.moderate) return null;
  const name = user.sellerProfile?.businessName ?? user.fullName;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`h-8 px-3 text-xs font-semibold rounded-lg cursor-pointer ${
          user.suspended ? 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50' : 'bg-red-600 hover:bg-red-700 text-white'
        }`}
      >
        {user.suspended ? 'Reinstate account' : 'Suspend account'}
      </button>
      {open && (
        <ConfirmDialog
          title={user.suspended ? 'Reinstate account' : 'Suspend account'}
          message={
            user.suspended ? (
              <>Allow <strong>{name}</strong> to sign in and trade again?</>
            ) : (
              <>
                Suspending <strong>{name}</strong> signs them out on every device, hides their listings and blocks sign-in. They receive the reason by email.
              </>
            )
          }
          confirmLabel={user.suspended ? 'Reinstate' : 'Suspend'}
          danger={!user.suspended}
          reasonLabel={user.suspended ? undefined : 'Reason shown to the user'}
          reasonRequired={!user.suspended}
          onConfirm={(reason) => mutation.mutateAsync(reason)}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
