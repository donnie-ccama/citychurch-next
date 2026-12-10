// Shown when an admin API call returns 401 or 403.
export function isSessionEnded(res: Response): boolean {
  return res.status === 401 || res.status === 403;
}

export function SessionEndedNotice({ path }: { path: string }) {
  return (
    <div
      role="alert"
      style={{
        padding: '0.75rem 1rem',
        marginBottom: '1.5rem',
        border: '1px solid var(--border-color)',
        borderRadius: '8px',
        backgroundColor: 'var(--bg-card)',
        color: 'var(--text-primary)',
      }}
    >
      Your session ended.{' '}
      <a href={`/admin/login?redirect=${encodeURIComponent(path)}`}>Sign in again.</a>
    </div>
  );
}
