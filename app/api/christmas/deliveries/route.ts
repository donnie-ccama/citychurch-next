import { NextRequest, NextResponse } from 'next/server';
import { matchesSecret } from '@/lib/christmas-ticket-security';
import { processChristmasDeliveries } from '@/lib/christmas-deliveries';
export const maxDuration = 60;
export async function GET(request: NextRequest) {
  if (!matchesSecret(request.headers.get('authorization'),process.env.CRON_SECRET ? `Bearer ${process.env.CRON_SECRET}` : undefined)) return NextResponse.json({error:'Unauthorized'},{status:401});
  const result = await processChristmasDeliveries();
  return NextResponse.json(result,{headers:{'Cache-Control':'no-store'}});
}
