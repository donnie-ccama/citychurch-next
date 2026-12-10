export async function readError(res: Response, fallback: string): Promise<string> {
  try {
    const body = await res.json();
    if (typeof body?.error === 'string' && body.error) return body.error;
  } catch {
    // The body is not JSON. Use the fallback.
  }
  return fallback;
}
