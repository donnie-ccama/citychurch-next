import { approveDtkRequest, denyDtkRequest } from '@/app/admin/actions';
import DtkAdminSubmitButton from '@/components/DtkAdminSubmitButton';
import { createAdminClient } from '@/lib/supabase-admin';
import { requireAdmin } from '@/lib/dtk/server';
import type { DtkRequestStatus } from '@/lib/dtk/access';
import type { DtkLang } from '@/lib/dtk/pages';
import '../admin-crud.css';
import './discipleship-admin.css';

type DtkRequestRow = {
  id: string;
  name: string;
  email: string;
  note: string | null;
  status: DtkRequestStatus;
  created_at: string;
  language: DtkLang;
};

const SECTIONS: { status: DtkRequestStatus; title: string }[] = [
  { status: 'pending', title: 'Pending' },
  { status: 'approved', title: 'Approved' },
  { status: 'denied', title: 'Denied' },
];

export default async function AdminDiscipleshipPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requireAdmin();
  const { error } = await searchParams;

  const { data } = await createAdminClient()
    .from('dtk_access_requests')
    .select('id, name, email, note, status, created_at, language')
    .order('created_at', { ascending: false });
  const rows = (data ?? []) as DtkRequestRow[];

  return (
    <div className="admin-crud">
      <h1 className="dtk-admin-title">Discipleship Kit Access</h1>
      <p className="admin-crud-note">
        Approving sends a set-password email to people without an account.
      </p>
      {error && (
        <p role="alert" className="admin-crud-note dtk-admin-error" data-error>
          {error}
        </p>
      )}

      {SECTIONS.map(({ status, title }) => {
        const list = rows.filter((r) => r.status === status);
        return (
          <section key={status} className="dtk-admin-section">
            <h2>
              {title} ({list.length})
            </h2>
            {list.length === 0 ? (
              <p className="dtk-admin-none">None.</p>
            ) : (
              <div className="admin-crud-table-wrap">
                <table className="admin-crud-table dtk-admin-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Language</th>
                      <th>Note</th>
                      <th>Requested</th>
                      <th aria-label="Actions" />
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((r) => (
                      <tr key={r.id}>
                        <td>{r.name}</td>
                        <td>{r.email}</td>
                        <td>{r.language === 'es' ? 'ES' : 'EN'}</td>
                        <td>{r.note ?? ''}</td>
                        <td>{new Date(r.created_at).toLocaleDateString('en-US')}</td>
                        <td>
                          {status !== 'approved' && (
                            <form action={approveDtkRequest}>
                              <input type="hidden" name="id" value={r.id} />
                              <DtkAdminSubmitButton
                                label="Approve"
                                pendingLabel="Approving…"
                                target={r.email}
                              />
                            </form>
                          )}
                          {status !== 'denied' && (
                            <form action={denyDtkRequest}>
                              <input type="hidden" name="id" value={r.id} />
                              {status === 'approved' ? (
                                <DtkAdminSubmitButton
                                  label="Revoke"
                                  pendingLabel="Revoking…"
                                  target={r.email}
                                />
                              ) : (
                                <DtkAdminSubmitButton
                                  label="Deny"
                                  pendingLabel="Denying…"
                                  target={r.email}
                                />
                              )}
                            </form>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
