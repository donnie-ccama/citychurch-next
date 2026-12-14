'use server';
import { after } from 'next/server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase-admin';
import { christmasCrmApi } from '@/lib/christmas-crm-integration';
import { validToken } from '@/lib/christmas-ticket-security';

export async function releaseChristmasSeats(token: string) {
  if (!validToken(token)) redirect('/christmas');
  const { data, error } = await createAdminClient().rpc('release_christmas_reservation', { p_token: token });
  if (error) throw new Error('Unable to release these seats.');
  const crmId: unknown = data?.crm_registration_id;
  if (data?.outcome === 'released' && typeof crmId === 'string' && crmId) {
    // The minute reconciliation also writes Revoked, so a failed call here only delays the CRM.
    after(async () => {
      try {
        await christmasCrmApi().updateGuest(crmId, { christmasApproval: 'REVOKED' });
      } catch {
        console.error('[Christmas Release] CRM update left to reconciliation');
      }
    });
  }
  revalidatePath('/christmas');
  redirect(`/christmas/release/${token}`);
}
