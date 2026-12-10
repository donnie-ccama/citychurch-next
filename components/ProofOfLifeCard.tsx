'use client';

import { DialogTrigger, type DialogController } from '@ui-sdk/react/dialog';

export interface ProofOfLifeSubmission {
  id: string;
  photo_url: string;
  description: string | null;
  created_at: string;
}

interface ProofOfLifeCardProps {
  submission: ProofOfLifeSubmission;
  controller: DialogController<ProofOfLifeSubmission>;
}

export default function ProofOfLifeCard({
  submission,
  controller,
}: ProofOfLifeCardProps) {
  const { photo_url, description, created_at } = submission;
  const date = new Date(created_at).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <DialogTrigger
      controller={controller}
      payload={submission}
      className="pol-card card-hover"
      data-pol-id={submission.id}
    >
      {/* Photo: natural aspect ratio, no cropping */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={photo_url}
        alt={description ? '' : 'Community photo'}
        loading="lazy"
        className="pol-card-photo"
      />

      <span className="pol-card-body">
        {description && <span className="pol-card-text">{description}</span>}
        <span className="pol-card-date">{date}</span>
      </span>
    </DialogTrigger>
  );
}
