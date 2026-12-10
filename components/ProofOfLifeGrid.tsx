'use client';

import { useState } from 'react';
import {
  createDialogController,
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogTitle,
} from '@ui-sdk/react/dialog';
import ProofOfLifeCard, { type ProofOfLifeSubmission } from './ProofOfLifeCard';

interface ProofOfLifeGridProps {
  initialSubmissions: ProofOfLifeSubmission[];
}

export default function ProofOfLifeGrid({ initialSubmissions }: ProofOfLifeGridProps) {
  const [submissions] = useState<ProofOfLifeSubmission[]>(initialSubmissions);
  const [controller] = useState(() => createDialogController<ProofOfLifeSubmission>());

  if (submissions.length === 0) {
    return (
      <div
        style={{
          textAlign: 'center',
          padding: '4rem 2rem',
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: '12px',
        }}
      >
        <p style={{ color: 'var(--text-secondary)', fontSize: '1rem', lineHeight: 1.6 }}>
          No photos yet! Be the first to share a moment.
        </p>
      </div>
    );
  }

  return (
    <>
      {/* Masonry Layout */}
      <div className="pol-masonry">
        {submissions.map((submission) => (
          <div key={submission.id} className="reveal pol-masonry-item">
            <ProofOfLifeCard submission={submission} controller={controller} />
          </div>
        ))}
      </div>

      <style>{`
        .pol-masonry {
          columns: 3;
          column-gap: 1.5rem;
        }
        .pol-masonry-item {
          break-inside: avoid;
          margin-bottom: 1.5rem;
        }

        /* Tablet: 2 columns */
        @media (max-width: 1024px) {
          .pol-masonry {
            columns: 2;
          }
        }

        /* Phone: single column */
        @media (max-width: 640px) {
          .pol-masonry {
            columns: 1;
          }
        }
      `}</style>

      <Dialog controller={controller}>
        <DialogBackdrop className="pol-backdrop" />
        <DialogContent<ProofOfLifeSubmission> className="pol-dialog">
          {(state) => {
            const selected = state.payload;
            if (!selected) return null;
            return (
              <>
                <DialogClose className="pol-dialog-close" aria-label="Close">
                  &times;
                </DialogClose>

                {/* Image: full natural size */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={selected.photo_url}
                  alt=""
                  className="pol-dialog-photo"
                />

                <div className="pol-dialog-details">
                  <DialogTitle
                    className={
                      selected.description
                        ? 'pol-dialog-caption'
                        : 'pol-dialog-caption pol-dialog-caption-hidden'
                    }
                    render={<p />}
                  >
                    {selected.description || 'Community photo'}
                  </DialogTitle>
                  <p className="pol-dialog-date">
                    {new Date(selected.created_at).toLocaleDateString('en-US', {
                      weekday: 'long',
                      month: 'long',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </p>
                </div>
              </>
            );
          }}
        </DialogContent>
      </Dialog>
    </>
  );
}
