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
