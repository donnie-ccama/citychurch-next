import { NextResponse } from 'next/server';
import { escapeTicketHtml } from '@/lib/christmas-ticket-security';

export function confirmPageResponse(
  token: string,
  action: 'approve' | 'reject',
  sentence: string,
  buttonLabel: string
): NextResponse {
  const formAction = escapeTicketHtml(
    `/api/proof-of-life/${action}?token=${encodeURIComponent(token)}`
  );
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex" />
  <title>${escapeTicketHtml(buttonLabel)} — Citychurch</title>
  <style>
    body { font-family: 'Inter', system-ui, sans-serif; background: #faf9f6; color: #2a2520; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 1rem; }
    .card { background: white; border: 1px solid #e8e4de; border-radius: 12px; padding: 3rem 2rem; max-width: 440px; text-align: center; box-shadow: 0 2px 8px rgba(0,0,0,0.04); }
    p { color: #6b6560; line-height: 1.6; }
    button { margin-top: 1.5rem; padding: 0.75rem 1.5rem; background: #c9302c; color: white; border: 0; border-radius: 8px; font-weight: 600; font-size: 1rem; cursor: pointer; }
  </style>
</head>
<body>
  <div class="card">
    <p>${escapeTicketHtml(sentence)}</p>
    <form method="post" action="${formAction}">
      <button type="submit">${escapeTicketHtml(buttonLabel)}</button>
    </form>
  </div>
</body>
</html>`;
  return new NextResponse(html, {
    status: 200,
    headers: { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' },
  });
}
