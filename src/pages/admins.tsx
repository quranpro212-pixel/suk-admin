import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UserPlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import type { AdminDto, AdminRole } from '@/shared';
import { Badge, ConfirmDialog, filterInput, PageHeader, StatusIcons, TableCard, TableState, td, th } from '@/components/admin-ui';
import { SuperAdminOnly } from '@/components/super-only';
import { Alert, Modal, Select, TextInput } from '@/components/ui';
import { api } from '@/lib/api';
import { ROLE_LABEL, useAdminAuth } from '@/lib/auth';
import { ApiError, errorMessage } from '@/lib/errors';
import { dateTime } from '@/lib/format';

const ROLES: AdminRole[] = ['support', 'moderator', 'super_admin'];
const ROLE_HELP: Record<AdminRole, string> = {
  support: 'Read everything, resolve reports',
  moderator: 'Support + suspend users, verify sellers, moderate listings, manage categories',
  super_admin: 'Everything, including admin accounts and the audit log',
};

function CreateAdmin({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ fullName: '', email: '', password: '', role: 'support' as AdminRole });
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [error, setError] = useState<string | null>(null);
  const create = useMutation({
    mutationFn: () => api<AdminDto>('/admin/admins', { method: 'POST', body: f }),
    onSuccess: (a) => {
      toast.success(`${a.fullName} can now sign in as ${ROLE_LABEL[a.role]}`);
      qc.invalidateQueries({ queryKey: ['admins'] });
      onClose();
    },
    onError: (e) => {
      if (e instanceof ApiError) setErrors(e.fieldErrors);
      setError(errorMessage(e));
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setErrors({});
    setError(null);
    create.mutate();
  };

  return (
    <Modal title="Add administrator" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        {error && <Alert>{error}</Alert>}
        <TextInput label="Full name" required value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} error={errors.fullName?.[0]} />
        <TextInput label="Work email" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} error={errors.email?.[0]} />
        <TextInput
          label="Temporary password"
          type="password"
          autoComplete="new-password"
          required
          value={f.password}
          onChange={(e) => setF({ ...f, password: e.target.value })}
          hint="At least 12 characters with a letter and a number. Share it securely; it is never emailed."
          error={errors.password?.[0]}
        />
        <Select label="Role" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as AdminRole })} hint={ROLE_HELP[f.role]}>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABEL[r]}
            </option>
          ))}
        </Select>
        <button type="submit" disabled={create.isPending} className="w-full h-10 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg disabled:opacity-50 cursor-pointer">
          {create.isPending ? 'Creating…' : 'Create administrator'}
        </button>
      </form>
    </Modal>
  );
}

function Admins() {
  const qc = useQueryClient();
  const { admin: me } = useAdminAuth();
  const { data, isLoading, error } = useQuery({ queryKey: ['admins'], queryFn: () => api<AdminDto[]>('/admin/admins') });
  const [creating, setCreating] = useState(false);
  const [toggling, setToggling] = useState<AdminDto | null>(null);
  const [resetting, setResetting] = useState<AdminDto | null>(null);

  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: { role?: AdminRole; disabled?: boolean } }) => api(`/admin/admins/${id}`, { method: 'PATCH', body }),
    onSuccess: () => {
      toast.success('Administrator updated');
      qc.invalidateQueries({ queryKey: ['admins'] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <>
      <PageHeader
        title="Admin accounts"
        description="Each staff member has their own account, so every action in the audit log is attributable. At least one active super admin is always kept."
        actions={
          <button type="button" onClick={() => setCreating(true)} className="h-9 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer">
            <UserPlus className="w-4 h-4" /> Add administrator
          </button>
        }
      />
      <TableCard>
        <thead className="bg-slate-50/70 border-b border-slate-200">
          <tr>
            <th className={th}>Administrator</th>
            <th className={th}>Role</th>
            <th className={th}>Status</th>
            <th className={th}>Two-factor</th>
            <th className={th}>Last sign-in</th>
            <th className={`${th} text-right`}>Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          <TableState loading={isLoading} error={error} empty={data?.length === 0} colSpan={6} />
          {data?.map((a) => {
            const self = a.id === me?.id;
            return (
              <tr key={a.id}>
                <td className={td}>
                  <p className="font-semibold text-slate-900">
                    {a.fullName} {self && <span className="text-xs font-normal text-slate-500">(you)</span>}
                  </p>
                  <p className="text-xs text-slate-500">{a.email}</p>
                </td>
                <td className={td}>
                  <select
                    aria-label={`Role for ${a.fullName}`}
                    value={a.role}
                    disabled={self || update.isPending}
                    onChange={(e) => update.mutate({ id: a.id, body: { role: e.target.value as AdminRole } })}
                    className={filterInput}
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABEL[r]}
                      </option>
                    ))}
                  </select>
                </td>
                <td className={td}>
                  {a.disabled ? (
                    <Badge tone="critical" icon={StatusIcons.Ban}>
                      Disabled
                    </Badge>
                  ) : (
                    <Badge tone="good" icon={StatusIcons.CheckCircle2}>
                      Active
                    </Badge>
                  )}
                </td>
                <td className={td}>
                  {a.twoFactorEnabled ? (
                    <Badge tone="good" icon={StatusIcons.CheckCircle2}>
                      On
                    </Badge>
                  ) : (
                    <Badge tone="warning" icon={StatusIcons.AlertTriangle}>
                      Not set up
                    </Badge>
                  )}
                </td>
                <td className={`${td} text-xs text-slate-600 whitespace-nowrap`}>{dateTime(a.lastLoginAt)}</td>
                <td className={`${td} text-right whitespace-nowrap space-x-2`}>
                  {!self && a.twoFactorEnabled && (
                    <button
                      type="button"
                      onClick={() => setResetting(a)}
                      className="h-8 px-2.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer"
                    >
                      Reset 2FA
                    </button>
                  )}
                  {!self && (
                    <button
                      type="button"
                      onClick={() => setToggling(a)}
                      className={`h-8 px-2.5 text-xs font-semibold rounded-lg cursor-pointer ${a.disabled ? 'border border-slate-300 bg-white' : 'bg-red-600 hover:bg-red-700 text-white'}`}
                    >
                      {a.disabled ? 'Enable' : 'Disable'}
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </TableCard>

      {creating && <CreateAdmin onClose={() => setCreating(false)} />}
      {resetting && (
        <ConfirmDialog
          title="Reset two-factor authentication"
          message={
            <>
              Only do this after confirming the request with {resetting.fullName} in person or by phone. Their authenticator and recovery codes stop
              working, they’re signed out everywhere, and they must set up 2FA again at next sign-in.
            </>
          }
          confirmLabel="Reset 2FA"
          danger
          onConfirm={async () => {
            await api(`/admin/admins/${resetting.id}/reset-2fa`, { method: 'POST' });
            toast.success(`2FA reset for ${resetting.fullName}`);
            qc.invalidateQueries({ queryKey: ['admins'] });
          }}
          onClose={() => setResetting(null)}
        />
      )}
      {toggling && (
        <ConfirmDialog
          title={toggling.disabled ? 'Enable administrator' : 'Disable administrator'}
          message={
            toggling.disabled ? (
              <>Allow {toggling.fullName} to sign in again?</>
            ) : (
              <>{toggling.fullName} is signed out everywhere and can’t sign in until re-enabled.</>
            )
          }
          confirmLabel={toggling.disabled ? 'Enable' : 'Disable'}
          danger={!toggling.disabled}
          onConfirm={() => update.mutateAsync({ id: toggling.id, body: { disabled: !toggling.disabled } })}
          onClose={() => setToggling(null)}
        />
      )}
    </>
  );
}

export function AdminsPage() {
  return (
    <SuperAdminOnly>
      <Admins />
    </SuperAdminOnly>
  );
}
