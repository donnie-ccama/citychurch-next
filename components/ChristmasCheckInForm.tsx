'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { checkInHousehold } from '@/app/check-in/actions';
const messages:Record<string,string>={saved:'Arrival saved. CRM delivery is queued.',already_saved:'This arrival was already saved.',stale:'Another staff member updated this household. Review the latest count before continuing.',unauthorized:'Please sign in with an authorized staff account.',wrong_party:'This ticket is for a different party.',outside_event_day:'Check-in is available only on the party date.',not_approved:'This ticket is no longer approved. Ask the registration team for help.',invalid_count:'Check the number arriving. It must fit within the approved household size.',unavailable:'Check-in could not be confirmed. Retry to safely check whether it was saved.',conflict:'This request conflicts with an earlier arrival. Refresh and review the household.'};
export default function ChristmasCheckInForm({token,banquetId,total,approved}:{token:string;banquetId:string;total:number;approved:number}) {
  const router=useRouter(); const [guests,setGuests]=useState(approved-total); const [busy,setBusy]=useState(false); const [message,setMessage]=useState('');
  const [request,setRequest]=useState<{token:string;banquetId:string;guests:number;expectedTotal:number;requestId:string}|null>(null);
  const [done,setDone]=useState(false);
  async function submit(e:React.FormEvent) {
    e.preventDefault(); if(busy || done) return;
    if(!navigator.onLine) {setMessage('You are offline. No check-in was submitted. Use the staff backup roster.');return;}
    setBusy(true);
    const input=request??{token,banquetId,guests,expectedTotal:total,requestId:crypto.randomUUID()}; setRequest(input);
    try {
      const result=await checkInHousehold(input);setMessage(messages[result.outcome]??'Unable to check in this household.');
      if(['saved','already_saved'].includes(result.outcome)) setDone(true);
      if(result.outcome!=='unavailable') {setRequest(null);router.refresh();}
    } catch {setMessage('Connection interrupted. Retry with the same details to safely confirm this arrival.');}
    finally {setBusy(false);}
  }
  if(total>=approved) return <p role="status" className="ticket-success">All {approved} household members are checked in.</p>;
  return <form onSubmit={submit}><label htmlFor="arrivals">People arriving now</label><input id="arrivals" type="number" min={1} max={approved-total} value={guests} disabled={busy||!!request||done} onChange={e=>setGuests(Number(e.target.value))} required/>
    <button className="ticket-button" disabled={busy||done} type="submit">{busy?'Saving…':request?'Retry this arrival':'Check in household'}</button><p role="status" aria-live="polite">{message}</p>{done&&<button className="ticket-button" type="button" onClick={()=>{setDone(false);setGuests(approved-total);setMessage('');}}>Record another arrival</button>}</form>;
}
