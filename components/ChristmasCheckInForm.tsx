'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@ui-sdk/react/button';
import { Field, FieldError, FieldLabel } from '@ui-sdk/react/field';
import {
  NumberInput,
  NumberInputControl,
  NumberInputDecrement,
  NumberInputGroup,
  NumberInputIncrement,
} from '@ui-sdk/react/number-input';
import { checkInHousehold } from '@/app/check-in/actions';
const messages:Record<string,string>={saved:'Arrival saved. CRM delivery is queued.',already_saved:'This arrival was already saved.',stale:'Another staff member updated this household. Review the latest count before continuing.',unauthorized:'Please sign in with an authorized staff account.',wrong_party:'This ticket is for a different party.',outside_event_day:'Check-in is available only on the party date.',not_approved:'This ticket is no longer approved. Ask the registration team for help.',invalid_count:'Check the number arriving. It must fit within the approved household size.',unavailable:'Check-in could not be confirmed. Retry to safely check whether it was saved.',conflict:'This request conflicts with an earlier arrival. Refresh and review the household.'};
export default function ChristmasCheckInForm({token,banquetId,total,approved}:{token:string;banquetId:string;total:number;approved:number}) {
  const router=useRouter(); const [guests,setGuests]=useState<number|null>(approved-total); const [busy,setBusy]=useState(false); const [message,setMessage]=useState('');
  const [request,setRequest]=useState<{token:string;banquetId:string;guests:number;expectedTotal:number;requestId:string}|null>(null);
  const [done,setDone]=useState(false); const [invalid,setInvalid]=useState(false);
  const left=approved-total;
  // A refresh after a save brings a new total. Keep the saved message and follow the new count.
  const [shownTotal,setShownTotal]=useState(total);
  if(total!==shownTotal) {setShownTotal(total);setGuests(left);setInvalid(false);}
  const complete=total>=approved&&!request;
  async function submit(e:React.FormEvent) {
    e.preventDefault(); if(busy || done) return;
    if(!request && (guests===null || !Number.isInteger(guests) || guests<1 || guests>left)) {setInvalid(true);return;}
    if(!navigator.onLine) {setMessage('You are offline. No check-in was submitted. Use the staff backup roster.');return;}
    setBusy(true);
    const input=request??{token,banquetId,guests:guests as number,expectedTotal:total,requestId:crypto.randomUUID()}; setRequest(input);
    try {
      const result=await checkInHousehold(input);setMessage(result.outcome==='saved'?`Arrival saved for ${input.guests} ${input.guests===1?'person':'people'}. CRM delivery is queued.`:messages[result.outcome]??'Unable to check in this household.');
      if(['saved','already_saved'].includes(result.outcome)) setDone(true);
      if(result.outcome!=='unavailable') {setRequest(null);router.refresh();}
    } catch {setMessage('Connection interrupted. Retry with the same details to safely confirm this arrival.');}
    finally {setBusy(false);}
  }
  const allIn=<p role="status" className="ticket-success">All {approved} household members are checked in.</p>;
  if(complete&&!message) return allIn;
  return <form onSubmit={submit}>
    {!complete&&<Field invalid={invalid||undefined}>
      <FieldLabel>People arriving now</FieldLabel>
      <NumberInput value={guests} onValueChange={value=>{setGuests(value);setInvalid(false);}} disabled={busy||!!request||done}>
        <NumberInputGroup>
          <NumberInputDecrement aria-label="Fewer people" disabled={guests!==null&&guests<=1} />
          <NumberInputControl />
          <NumberInputIncrement aria-label="More people" disabled={guests!==null&&guests>=left} />
        </NumberInputGroup>
      </NumberInput>
      {invalid&&<FieldError match>Enter a number from 1 to {left}.</FieldError>}
    </Field>}
    {!complete&&<Button className="ticket-button" type="submit" disabled={busy||done} focusableWhenDisabled>{busy?'Saving…':request?'Retry this arrival':'Check in household'}</Button>}
    <p role="status" aria-live="polite">{message}</p>
    {complete?allIn:done&&<Button className="ticket-button" type="button" onClick={()=>{setDone(false);setGuests(left);setInvalid(false);setMessage('');}}>Record another arrival</Button>}
  </form>;
}
