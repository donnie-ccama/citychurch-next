'use client';

import { useRef } from 'react';
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@ui-sdk/react/alert-dialog';
import { cancelChristmasReservation } from '@/app/admin/christmas/actions';
import { SessionEndedNotice } from '@/app/admin/session-ended-notice';

const CANCEL_ERROR = 'We could not cancel this reservation. Try again.';
const TRIGGER_CLASS = 'cancel-reservation-trigger';
const CHRISTMAS_ADMIN_HEADING_ID = 'christmas-admin-heading';

class SessionEndedError extends Error {}

// After a cancel, the page removes this row's trigger. Send focus to the
// next Cancel button, then the one before it, then the page heading.
function focusAfterCancel(own: HTMLElement | null): HTMLElement | null {
  const triggers = [...document.querySelectorAll<HTMLElement>(`.${TRIGGER_CLASS}`)];
  const index = own ? triggers.indexOf(own) : -1;
  return (
    triggers[index + 1] ??
    (index > 0 ? triggers[index - 1] : undefined) ??
    document.getElementById(CHRISTMAS_ADMIN_HEADING_ID)
  );
}

export default function CancelChristmasReservationButton({
  reservationId,
  contactName,
}: {
  reservationId: string;
  contactName: string;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const cancelled = useRef(false);

  async function cancelReservation() {
    cancelled.current = false;
    const formData = new FormData();
    formData.set('reservationId', reservationId);
    let result;
    try {
      result = await cancelChristmasReservation(formData);
    } catch {
      throw new Error(CANCEL_ERROR);
    }
    if (!result.ok) throw new SessionEndedError();
    cancelled.current = true;
  }

  return (
    <AlertDialog pendingAnnouncement="Cancelling reservation">
      <AlertDialogTrigger
        ref={trigger}
        className={TRIGGER_CLASS}
        aria-label={`Cancel ${contactName}’s reservation`}
      >
        Cancel
      </AlertDialogTrigger>
      <AlertDialogBackdrop />
      <AlertDialogContent
        className="cancel-reservation-dialog"
        finalFocus={() =>
          cancelled.current ? focusAfterCancel(trigger.current) : trigger.current
        }
      >
        <div data-slot="stack">
          <AlertDialogTitle>Cancel this reservation?</AlertDialogTitle>
          <AlertDialogDescription>
            This cancels the reservation for {contactName} and frees their seats.
          </AlertDialogDescription>
        </div>
        <AlertDialogClose
          data-variant="solid"
          value="confirm"
          data-agent-confirm={`Cancels the Christmas reservation for ${contactName} and frees their seats`}
          action={cancelReservation}
          render={(props, state) => (
            <div data-slot="stack">
              {state.error instanceof SessionEndedError ? (
                <SessionEndedNotice path="/admin/christmas" />
              ) : (
                <p className="cancel-reservation-error" role="alert">
                  {state.error instanceof Error ? state.error.message : ''}
                </p>
              )}
              <div data-slot="row">
                <AlertDialogClose>Keep the reservation</AlertDialogClose>
                <button {...props}>
                  {state.pending ? 'Cancelling…' : 'Cancel reservation'}
                </button>
              </div>
            </div>
          )}
        />
      </AlertDialogContent>
    </AlertDialog>
  );
}
