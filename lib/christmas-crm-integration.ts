import 'server-only';
import { createAdminClient } from '@/lib/supabase-admin';
import { CHRISTMAS_MEETINGS, createChristmasCrmApi, crmApprovalStatus, isCrmStaffGuestCountEdit, matchChristmasGuest, type CrmGuest } from '@/lib/christmas-crm-api';

export function christmasCrmApi(signal?: AbortSignal) {
  const key = process.env.CRM_CHRISTMAS_API_KEY;
  if (!key) throw new Error('Christmas CRM API is not configured');
  return createChristmasCrmApi({url: 'https://citychurch.citykid.me', key, signal});
}

type Reservation = {
  id: string; confirmation_code: string; status: string; banquet_id: string | null;
  guest_count: number; crm_revision: number; crm_registration_id: string | null;
  approval_status: string; approval_updated_at: string | null;
};
async function applyGuestApproval(r: Reservation, guest: CrmGuest, date: string) {
  const status = crmApprovalStatus(guest.christmasApproval);
  if (r.approval_updated_at && Date.parse(guest.updatedAt) <= Date.parse(r.approval_updated_at)) return;
  const {data, error} = await createAdminClient().rpc('apply_christmas_approval', {
    p_confirmation_code: r.confirmation_code, p_event_date: date,
    p_crm_registration_id: guest.id, p_status: status, p_updated_at: guest.updatedAt,
  });
  if (error || !['updated', 'unchanged'].includes(data?.outcome)) throw new Error('Approval reconciliation requires review');
}

// Full bounded reconciliation recovers missed notifications, including revocations.
// Existing legacy guests are matched by their exact confirmation-code suffix once.
export async function reconcileChristmasCrm() {
  const db = createAdminClient(), api = christmasCrmApi(AbortSignal.timeout(20000));
  const [guests, reservations, parties] = await Promise.all([
    api.listGuests(),
    db.from('christmas_reservations').select('id,confirmation_code,status,banquet_id,guest_count,crm_revision,crm_registration_id,approval_status,approval_updated_at').limit(1001),
    db.from('christmas_banquets').select('id,event_date'),
  ]);
  if (reservations.error || parties.error || !reservations.data || reservations.data.length > 1000) throw new Error('Christmas reconciliation could not load reservations');
  const dates = new Map(parties.data?.map(p => [p.id, p.event_date]));
  let synced = 0, missing = 0, failed = 0, countsFromCrm = 0;
  for (let start = 0; start < reservations.data.length; start += 5) {
    await Promise.all(reservations.data.slice(start, start + 5).map(async (reservation: Reservation) => {
      let r = reservation;
      try {
        let guest = matchChristmasGuest(guests, r.confirmation_code);
        if (!guest) {
          if (r.status === 'cancelled') return;
          missing++;
          const {data: job, error: jobError} = await db.from('christmas_delivery_jobs').select('id,state,attempts,sent_at').eq('reservation_id', r.id).eq('kind','registration').order('created_at',{ascending:false}).limit(1).maybeSingle();
          if (jobError) throw new Error('Registration repair unavailable');
          if (!job) {
            const {error} = await db.from('christmas_delivery_jobs').upsert({reservation_id:r.id,kind:'registration',dedupe_key:`registration:${r.id}`},{onConflict:'dedupe_key',ignoreDuplicates:true});
            if (error) throw new Error('Registration repair unavailable');
          } else if (job.state === 'sent' && Date.now() - Date.parse(job.sent_at) > 5 * 60 * 1000) {
            const {error} = await db.from('christmas_delivery_jobs').update({state:job.attempts >= 12 ? 'review' : 'pending',available_at:new Date().toISOString(),last_error:'CRM guest missing after workflow acceptance'}).eq('id',job.id).eq('state','sent');
            if (error) throw new Error('Registration repair unavailable');
          }
          return;
        }
        if (isCrmStaffGuestCountEdit(guest, r)) {
          // Staff own the household size. A refused count falls through, and the website count goes back to the CRM.
          const {data, error} = await db.rpc('apply_christmas_crm_guest_count', {
            p_reservation_id: r.id, p_guest_count: guest.registeredGuests, p_expected_revision: r.crm_revision,
          });
          if (error) throw new Error('Guest count reconciliation unavailable');
          if (data?.outcome === 'updated') {
            r = {...r, guest_count: guest.registeredGuests as number, crm_revision: data.crm_revision};
            guest = await api.updateGuest(guest.id, {websiteRevision: r.crm_revision});
            countsFromCrm++;
          } else {
            console.error('[Christmas CRM] Staff guest count refused', {confirmationCode: r.confirmation_code, outcome: data?.outcome});
          }
        }
        const date = r.banquet_id ? dates.get(r.banquet_id) : null;
        const meetingId = r.status === 'waitlisted' ? CHRISTMAS_MEETINGS.WAITLIST : date ? CHRISTMAS_MEETINGS[date] : null;
        const changed = guest.websiteRevision !== r.crm_revision || guest.registeredGuests !== r.guest_count
          || (meetingId && guest.meetingId !== meetingId);
        if (!guest.websiteConfirmationCode || changed || (r.status === 'cancelled' && guest.christmasApproval !== 'REVOKED')) {
          guest = await api.updateGuest(guest.id, {
            websiteConfirmationCode: r.confirmation_code, registeredGuests: r.guest_count, websiteRevision: r.crm_revision,
            ...(meetingId ? {meetingId} : {}),
            // Never infer approval from the old "Answered" RSVP status.
            christmasApproval: r.status === 'cancelled' ? 'REVOKED' : changed ? 'PENDING' : guest.christmasApproval ?? 'PENDING',
          });
        }
        if (r.status === 'confirmed' && date) await applyGuestApproval(r, guest, date);
        synced++;
      } catch {
        failed++;
      }
    }));
  }
  if (failed || missing) console.error('[Christmas CRM] Reconciliation needs attention', {failed, missing});
  return {synced, missing, failed, countsFromCrm};
}

export async function verifyChristmasCheckIn(token: string): Promise<boolean> {
  const db = createAdminClient();
  const {data: ticket, error} = await db.from('christmas_tickets').select('reservation_id').eq('token', token).maybeSingle();
  if (error) throw new Error('Ticket service unavailable');
  if (!ticket) return false;
  const {data: r, error: re} = await db.from('christmas_reservations').select('*').eq('id', ticket.reservation_id).single();
  if (re) throw new Error('Reservation service unavailable');
  if (!r?.crm_registration_id || r.status !== 'confirmed') return false;
  const {data: party, error: pe} = await db.from('christmas_banquets').select('event_date').eq('id', r.banquet_id).single();
  if (pe) throw new Error('Party unavailable');
  const guest = await christmasCrmApi().getGuest(r.crm_registration_id);
  if (!guest || guest.websiteConfirmationCode !== r.confirmation_code || guest.meetingId !== CHRISTMAS_MEETINGS[party.event_date]
      || guest.registeredGuests !== r.guest_count || guest.websiteRevision !== r.crm_revision) return false;
  await applyGuestApproval(r, guest, party.event_date);
  return crmApprovalStatus(guest.christmasApproval) === 'approved';
}
