'use client';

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

const CANCEL_ERROR = 'We could not cancel this reservation. Try again.';

export default function CancelChristmasReservationButton({
  reservationId,
  contactName,
}: {
  reservationId: string;
  contactName: string;
}) {
  async function cancelReservation() {
    const formData = new FormData();
    formData.set('reservationId', reservationId);
    try {
      await cancelChristmasReservation(formData);
    } catch {
      throw new Error(CANCEL_ERROR);
    }
  }

  return (
    <AlertDialog pendingAnnouncement="Cancelling reservation">
      <AlertDialogTrigger
        className="cancel-reservation-trigger"
        aria-label={`Cancel ${contactName}’s reservation`}
      >
        Cancel
      </AlertDialogTrigger>
      <AlertDialogBackdrop />
      <AlertDialogContent className="cancel-reservation-dialog">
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
              <p className="cancel-reservation-error" role="alert">
                {state.error instanceof Error ? state.error.message : ''}
              </p>
              <div data-slot="row">
                <AlertDialogClose>Keep my reservation</AlertDialogClose>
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
