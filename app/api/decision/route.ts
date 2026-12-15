import { after, NextRequest, NextResponse } from 'next/server';
import { rejectBots } from '@/lib/bot-guard';
import { createAdminClient } from '@/lib/supabase-admin';
import { syncDecisionToCrm, validateDecisionRequest } from '@/lib/decision-request';

export async function POST(request: NextRequest) {
  const botResponse = await rejectBots();
  if (botResponse) return botResponse;
  try {
    const result = validateDecisionRequest(await request.json());
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    // Bots get the same answer as people, but nothing is saved.
    if (result.spam) {
      return NextResponse.json({ success: true });
    }

    const value = result.value;
    const { data, error } = await createAdminClient()
      .from('counseling_requests')
      .insert({
        request_type: value.requestType,
        full_name: value.fullName,
        email: value.email,
        phone: value.phone,
        street: value.street,
        city: value.city,
        state: value.state,
        postal_code: value.postalCode,
        question: value.question || null,
      })
      .select('id')
      .single();

    if (error) {
      console.error('[Decision DB Error]', error);
      return NextResponse.json({ error: 'Failed to save' }, { status: 500 });
    }

    // The row in Supabase is the backup. A failed CRM sync is marked there for a manual retry.
    after(async () => {
      const admin = createAdminClient();
      try {
        await syncDecisionToCrm(value);
        await admin.from('counseling_requests').update({ crm_synced_at: new Date().toISOString() }).eq('id', data.id);
      } catch (syncError) {
        console.error('[CRM Sync Error - Decision]', data.id, syncError);
        await admin.from('counseling_requests').update({ crm_error: String(syncError).slice(0, 1000) }).eq('id', data.id);
      }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[Decision API Error]', error);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}
