import { NextRequest, NextResponse } from 'next/server';
import { matchesSecret } from '@/lib/christmas-ticket-security';
import { processChristmasDeliveries } from '@/lib/christmas-deliveries';
import { reconcileChristmasCrm } from '@/lib/christmas-crm-integration';
export const maxDuration = 60;
export async function GET(request: NextRequest) {
  if (!matchesSecret(request.headers.get('authorization'), process.env.CRON_SECRET ? `Bearer ${process.env.CRON_SECRET}` : undefined)) return NextResponse.json({error: 'Unauthorized'}, {status: 401});
  // Keep the durable queue running during a CRM read outage (email may still work).
  const [delivery, reconciliation] = await Promise.allSettled([processChristmasDeliveries(), reconcileChristmasCrm()]);
  const result = {
    delivery: delivery.status === 'fulfilled' ? delivery.value : {failed: 1},
    reconciliation: reconciliation.status === 'fulfilled' ? reconciliation.value : {failed: 1},
  };
  return NextResponse.json(result, {status: result.delivery.failed || result.reconciliation.failed ? 503 : 200, headers: {'Cache-Control': 'no-store'}});
}
