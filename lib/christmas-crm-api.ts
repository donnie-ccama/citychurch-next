// This client receives credentials only from the server-side integration module.
export const CHRISTMAS_MEETINGS: Record<string, string> = {
  '2026-12-15': '5a07296b-795b-430b-a6bf-358ec91ff9cb',
  '2026-12-16': '9bd31bee-c15b-433a-a131-82b6636ae0a5',
  WAITLIST: '5745e2df-35c6-4c95-bf58-1d4f67623cc2',
};
export type CrmGuest = {
  id: string; name: string; websiteConfirmationCode: string | null;
  christmasApproval: string | null; registeredGuests: number | null;
  websiteRevision: number | null; updatedAt: string; meetingId: string;
};
export type CrmArrival = {
  id: string; guestId: string; confirmationCode: string; eventDate: string;
  guestsArrived: number; checkedInAt: string; staffEmail: string;
};
const guestFields = 'id name websiteConfirmationCode christmasApproval registeredGuests websiteRevision updatedAt meetingId';
const arrivalFields = 'id guestId confirmationCode eventDate guestsArrived checkedInAt staffEmail';
export function createChristmasCrmApi(config: {url: string; key: string; signal?: AbortSignal}, request: typeof fetch = fetch) {
  async function gql<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
    const response = await request(new URL('/graphql', config.url), {
      method: 'POST', headers: {Authorization: `Bearer ${config.key}`, 'Content-Type': 'application/json'},
      body: JSON.stringify({query, variables}), signal: config.signal ? AbortSignal.any([config.signal, AbortSignal.timeout(8000)]) : AbortSignal.timeout(8000), cache: 'no-store',
    });
    if (!response.ok) throw new Error(`Christmas CRM unavailable (${response.status})`);
    const result = await response.json();
    // GraphQL errors can contain input data. Keep them out of delivery logs.
    if (result.errors?.length || !result.data) throw new Error('Christmas CRM rejected the operation');
    return result.data as T;
  }
  async function getGuest(id: string) {
    const data = await gql<{meetingGuests: {edges: {node: CrmGuest}[]}}>(`query($id:UUID!){meetingGuests(first:1,filter:{id:{eq:$id}}){edges{node{${guestFields}}}}}`, {id});
    return data.meetingGuests.edges[0]?.node ?? null;
  }
  return {
    getGuest,
    async listGuests() {
      const all: CrmGuest[] = [];
      let after: string | null = null;
      for (let page = 0; page < 20; page++) {
        const data: {meetingGuests: {edges: {node: CrmGuest}[]; pageInfo: {hasNextPage: boolean; endCursor: string}}} = await gql(
          `query($after:String,$ids:[UUID!]!){meetingGuests(first:100,after:$after,filter:{meetingId:{in:$ids}}){edges{node{${guestFields}}} pageInfo{hasNextPage endCursor}}}`,
          {after, ids: Object.values(CHRISTMAS_MEETINGS)},
        );
        all.push(...data.meetingGuests.edges.map(e => e.node));
        if (!data.meetingGuests.pageInfo.hasNextPage) return all;
        after = data.meetingGuests.pageInfo.endCursor;
      }
      throw new Error('Christmas guest pagination limit reached');
    },
    async updateGuest(id: string, patch: Record<string, unknown>) {
      const data = await gql<{updateMeetingGuest: CrmGuest}>(`mutation($id:UUID!,$data:MeetingGuestUpdateInput!){updateMeetingGuest(id:$id,data:$data){${guestFields}}}`, {id, data: patch});
      return data.updateMeetingGuest;
    },
    async saveArrival(arrival: CrmArrival) {
      const read = async () => (await gql<{christmasArrivals: {edges: {node: CrmArrival}[]}}>(
        `query($id:UUID!){christmasArrivals(first:1,filter:{id:{eq:$id}}){edges{node{${arrivalFields}}}}}`, {id: arrival.id},
      )).christmasArrivals.edges[0]?.node ?? null;
      const matches = (saved: CrmArrival) => saved.id === arrival.id && saved.guestId === arrival.guestId
        && saved.confirmationCode === arrival.confirmationCode && saved.eventDate.slice(0,10) === arrival.eventDate
        && saved.guestsArrived === arrival.guestsArrived && Date.parse(saved.checkedInAt) === Date.parse(arrival.checkedInAt)
        && saved.staffEmail === arrival.staffEmail;
      let saved = await read();
      if (!saved) {
        try {
          saved = (await gql<{createChristmasArrival: CrmArrival}>(
            `mutation($data:ChristmasArrivalCreateInput!){createChristmasArrival(data:$data){${arrivalFields}}}`,
            {data: {...arrival, name: `${arrival.confirmationCode} · ${arrival.guestsArrived} arrived`}},
          )).createChristmasArrival;
        } catch (error) {
          // The UUID primary key is the dedupe constraint, including concurrent sends
          // and a successful commit whose response was lost.
          saved = await read();
          if (!saved) throw error;
        }
      }
      if (!matches(saved)) throw new Error('CRM arrival identity conflict; review required');
    },
  };
}

export function matchChristmasGuest(guests: CrmGuest[], code: string): CrmGuest | null {
  const matches = guests.filter(g => g.websiteConfirmationCode === code || (!g.websiteConfirmationCode && g.name.endsWith(` - ${code}`)));
  if (matches.length > 1) throw new Error('Multiple CRM guests match this reservation');
  return matches[0] ?? null;
}

// Each website change adds one to the revision. So a different count with the
// same revision can only come from a staff edit in the CRM.
export function isCrmStaffGuestCountEdit(
  guest: Pick<CrmGuest, 'websiteConfirmationCode' | 'registeredGuests' | 'websiteRevision'>,
  reservation: {status: string; guest_count: number; crm_revision: number},
) {
  return Boolean(guest.websiteConfirmationCode) && guest.registeredGuests !== null
    && guest.websiteRevision === reservation.crm_revision
    && guest.registeredGuests !== reservation.guest_count
    && ['confirmed', 'waitlisted'].includes(reservation.status);
}

export function crmApprovalStatus(value: string | null) {
  switch (value) {
    case null: case 'PENDING': return 'pending';
    case 'APPROVED': return 'approved';
    case 'DECLINED': return 'declined';
    case 'REVOKED': return 'revoked';
    default: throw new Error('Unknown Christmas approval status');
  }
}
