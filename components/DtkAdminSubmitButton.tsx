'use client';

import { useFormStatus } from 'react-dom';
import { Button } from '@ui-sdk/react/button';

// Submit button for the kit admin forms. Disabled while its form is working,
// so a slow invite email can't be sent twice by a second click.
export default function DtkAdminSubmitButton({
  label,
  pendingLabel,
  target,
}: {
  label: string;
  pendingLabel: string;
  target?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      disabled={pending}
      focusableWhenDisabled
      aria-busy={pending}
      aria-label={target ? `${pending ? pendingLabel : label} ${target}` : undefined}
      pendingAnnouncement={pendingLabel}
    >
      {pending ? pendingLabel : label}
    </Button>
  );
}
