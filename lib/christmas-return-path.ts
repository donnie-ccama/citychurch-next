export function safeReturnPath(path: string | null): string {
  return path && /^\/(?:admin|check-in)(?:\/|$)/.test(path) && !/[\\\r\n]/.test(path) ? path : '/admin';
}
