import { after, NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { matchesSecret, parseApproval } from '@/lib/christmas-ticket-security';
import { processChristmasDeliveries } from '@/lib/christmas-deliveries';
export async function POST(request: NextRequest) {
  if (!matchesSecret(request.headers.get('authorization'), process.env.CRM_CHRISTMAS_APPROVAL_SECRET ? `Bearer ${process.env.CRM_CHRISTMAS_APPROVAL_SECRET}` : undefined)) {
    return NextResponse.json({error:'Unauthorized'},{status:401});
  }
  const raw = await request.text();
  if (raw.length > 8192) return NextResponse.json({error:'Payload too large'},{status:413});
  let input;
  try { input = parseApproval(JSON.parse(raw)); } catch { return NextResponse.json({error:'Invalid approval payload'},{status:400}); }
  const {data,error} = await createAdminClient().rpc('apply_christmas_approval',{
    p_confirmation_code:input.confirmationCode,p_event_date:input.eventDate,p_crm_registration_id:input.crmRegistrationId,
    p_status:input.status,p_updated_at:input.updatedAt,
  });
  if (error) return NextResponse.json({error:'Approval could not be saved'},{status:503});
  if (!['updated','unchanged'].includes(data.outcome)) return NextResponse.json(data,{status:409});
  after(() => processChristmasDeliveries());
  return NextResponse.json(data);
}
