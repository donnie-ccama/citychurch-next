'use client';

import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from '@ui-sdk/react/collapsible';

export type DeliveryJob = {
  id: string;
  kind: string;
  state: string;
  attempts: number;
  last_error: string | null;
};

export default function DeliveryQueue({ jobs }: { jobs: DeliveryJob[] }) {
  return (
    <Collapsible className="delivery-queue">
      <CollapsibleTrigger className="delivery-queue-trigger">
        Delivery queue ({jobs.length} outstanding, up to 50 shown)
        <svg
          className="delivery-queue-chevron"
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </CollapsibleTrigger>
      <CollapsiblePanel className="delivery-queue-panel">
        {jobs.map((j) => (
          <p key={j.id}>
            {j.kind} · {j.state} · {j.attempts} attempts
            {j.last_error ? ` · ${j.last_error}` : ''}
          </p>
        ))}
      </CollapsiblePanel>
    </Collapsible>
  );
}
