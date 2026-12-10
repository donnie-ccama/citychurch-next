import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createChristmasCrmApi, matchChristmasGuest, crmApprovalStatus, isCrmStaffGuestCountEdit, type CrmGuest, type CrmArrival} from './christmas-crm-api.ts';
const guest: CrmGuest = {id:'g',name:'A Family - party of 4 - CC26-12345678',websiteConfirmationCode:null,christmasApproval:'PENDING',registeredGuests:4,websiteRevision:0,updatedAt:'2026-12-09T12:00:00Z',meetingId:'m'};
const arrival: CrmArrival = {id:'a',guestId:'g',confirmationCode:'CC26-12345678',eventDate:'2026-12-15',guestsArrived:2,checkedInAt:'2026-12-15T23:00:00Z',staffEmail:'staff@example.test'};
const api = (handler: (query:string,variables:Record<string,unknown>)=>unknown) => createChristmasCrmApi({url:'https://crm.example.test',key:'test-key'},async (_url,options) => {
 const {query,variables}=JSON.parse(String(options?.body));
 return Response.json({data:handler(query,variables)});
});
test('legacy mapping requires exact confirmation suffix and rejects ambiguity',()=>{
 assert.equal(matchChristmasGuest([guest],'CC26-12345678')?.id,'g');
 assert.equal(matchChristmasGuest([guest],'CC26-1234567'),null);
 assert.equal(matchChristmasGuest([{...guest,websiteConfirmationCode:'OTHER'}],'CC26-12345678'),null);
 assert.throws(()=>matchChristmasGuest([guest,{...guest,id:'duplicate'}],'CC26-12345678'),/Multiple/);
 assert.equal(crmApprovalStatus(null),'pending');
 assert.throws(()=>crmApprovalStatus('ANSWERED'),/Unknown/);
});
test('arrival retries read the UUID record without creating a second attendance',async()=>{
 let writes=0;let saved: CrmArrival|null=null;
 const client=api((query,vars)=>{
  if(query.startsWith('mutation')){writes++;saved=vars.data as CrmArrival;return {createChristmasArrival:saved};}
  return {christmasArrivals:{edges:saved?[{node:saved}]:[]}};
 });
 await client.saveArrival(arrival);await client.saveArrival(arrival);assert.equal(writes,1);
 await assert.rejects(()=>client.saveArrival({...arrival,guestsArrived:3}),/identity conflict/);
});
test('arrival reconciles a successful commit whose response was lost',async()=>{
 let saved: CrmArrival|null=null,writes=0;
 const client=api((query)=>{
  if(query.startsWith('mutation')){writes++;saved=arrival;throw new Error('network lost');}
  return {christmasArrivals:{edges:saved?[{node:saved}]:[]}};
 });
 await client.saveArrival(arrival);assert.equal(writes,1);
});
test('CRM errors and unavailable writes are not acknowledged as delivered',async()=>{
 const client=api(query=>{if(query.startsWith('mutation'))throw new Error('offline');return {christmasArrivals:{edges:[]}};});
 await assert.rejects(()=>client.saveArrival(arrival),/offline/);
 const rejected=createChristmasCrmApi({url:'https://crm.example.test',key:'test'},async()=>Response.json({errors:[{message:'private data'}]}));
 await assert.rejects(()=>rejected.getGuest('g'),e=> e instanceof Error && !e.message.includes('private data'));
});
test('guest reconciliation follows all pages',async()=>{
 const client=api((_query,vars)=>({meetingGuests:{edges:[{node:{...guest,id:vars.after?'second':'first'}}],pageInfo:{hasNextPage:!vars.after,endCursor:'cursor'}}}));
 assert.deepEqual((await client.listGuests()).map(g=>g.id),['first','second']);
});
test('a CRM guest count edit is a staff edit only when the website revision did not change',()=>{
 const synced={...guest,websiteConfirmationCode:'CC26-12345678',websiteRevision:2,registeredGuests:6};
 assert.equal(isCrmStaffGuestCountEdit(synced,{status:'confirmed',guest_count:5,crm_revision:2}),true);
 assert.equal(isCrmStaffGuestCountEdit(synced,{status:'waitlisted',guest_count:5,crm_revision:2}),true);
 assert.equal(isCrmStaffGuestCountEdit(synced,{status:'confirmed',guest_count:6,crm_revision:2}),false,'same count');
 assert.equal(isCrmStaffGuestCountEdit(synced,{status:'confirmed',guest_count:5,crm_revision:3}),false,'the website changed after the last sync');
 assert.equal(isCrmStaffGuestCountEdit(synced,{status:'cancelled',guest_count:5,crm_revision:2}),false,'cancelled reservation');
 assert.equal(isCrmStaffGuestCountEdit({...synced,registeredGuests:null},{status:'confirmed',guest_count:5,crm_revision:2}),false,'empty CRM count');
 assert.equal(isCrmStaffGuestCountEdit({...synced,websiteConfirmationCode:null},{status:'confirmed',guest_count:5,crm_revision:2}),false,'guest not linked yet');
});
