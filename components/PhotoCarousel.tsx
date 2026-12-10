'use client';

import { useEffect, useState } from 'react';
import { Button } from '@ui-sdk/react/button';
import {
  Carousel,
  CarouselContent,
  CarouselIndicator,
  CarouselIndicatorGroup,
  CarouselItem,
  CarouselNext,
  CarouselPlayToggle,
  CarouselPrevious,
  CarouselViewport,
} from '@ui-sdk/react/carousel';
import PhotoLightbox from './PhotoLightbox';

interface Photo {
  id: string;
  name: string;
  src: string;
  alt: string;
}

const AUTOPLAY_INTERVAL = 5000; // 5 seconds between slides

const iconProps = {
  width: 20,
  height: 20,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

export default function PhotoCarousel() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [page, setPage] = useState(1);
  // The user's last play choice. The lightbox pauses rotation without changing it.
  const [userPlaying, setUserPlaying] = useState(true);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  // Safari does not focus a button on click, so keep the opener to give focus back.
  const [opener, setOpener] = useState<HTMLElement | null>(null);

  // Fetch photos from the API route
  useEffect(() => {
    fetch('/api/carousel')
      .then((res) => res.json())
      .then((data) => {
        if (data.photos && data.photos.length > 0) {
          setPhotos(data.photos);
          if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            setUserPlaying(false);
          }
        } else {
          setError(true);
        }
        setLoading(false);
      })
      .catch(() => {
        setError(true);
        setLoading(false);
      });
  }, []);

  // Lightbox handlers
  const closeLightbox = () => setLightboxIndex(null);
  const lightboxPrev = () => {
    if (lightboxIndex !== null && lightboxIndex > 0) {
      setLightboxIndex(lightboxIndex - 1);
    }
  };
  const lightboxNext = () => {
    if (lightboxIndex !== null && lightboxIndex < photos.length - 1) {
      setLightboxIndex(lightboxIndex + 1);
    }
  };

  // Loading state: skeleton
  if (loading) {
    return (
      <div className="carousel-skeleton">
        <div className="carousel-skeleton-inner" />
      </div>
    );
  }

  // Error or no photos: do not render the section at all
  if (error || photos.length === 0) return null;

  const many = photos.length > 1;

  return (
    <>
      <Carousel
        className="photo-carousel"
        aria-label="Photo gallery from Citychurch"
        playing={userPlaying && lightboxIndex === null}
        onPlayingChange={(next) => {
          // Ignore pauses that come from the open lightbox.
          if (lightboxIndex === null) setUserPlaying(next);
        }}
        interval={AUTOPLAY_INTERVAL}
        loop
        onPageChange={(next) => setPage(next)}
      >
        <CarouselViewport>
          <CarouselContent>
            {photos.map((photo, i) => (
              <CarouselItem key={photo.id}>
                <Button
                  className="photo-carousel-open"
                  aria-label={`View larger: ${photo.alt}`}
                  onClick={(e) => {
                    setOpener(e.currentTarget);
                    setLightboxIndex(i);
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photo.src}
                    alt={photo.alt}
                    loading={i === 0 ? 'eager' : 'lazy'}
                    draggable={false}
                  />
                </Button>
              </CarouselItem>
            ))}
          </CarouselContent>
        </CarouselViewport>

        {photos[page - 1] && (
          <div className="photo-carousel-caption" aria-hidden="true">
            {photos[page - 1].alt}
          </div>
        )}

        {many && (
          <>
            <CarouselPrevious aria-label="Previous photo" />
            <CarouselNext aria-label="Next photo" />
            <CarouselPlayToggle>
              {(state) => (
                <>
                  <svg {...iconProps}>
                    {state.playing ? (
                      <path d="M8 5v14M16 5v14" />
                    ) : (
                      <polygon points="7 4 19 12 7 20" />
                    )}
                  </svg>
                  <span className="photo-carousel-sr">
                    {state.playing ? 'Pause photo rotation' : 'Play photo rotation'}
                  </span>
                </>
              )}
            </CarouselPlayToggle>
            <CarouselIndicatorGroup aria-label="Choose a photo">
              {photos.map((photo, i) => (
                <CarouselIndicator
                  key={photo.id}
                  page={i + 1}
                  aria-label={`Go to photo ${i + 1}`}
                />
              ))}
            </CarouselIndicatorGroup>
          </>
        )}
      </Carousel>

      {/* Lightbox modal */}
      {lightboxIndex !== null && photos[lightboxIndex] && (
        <PhotoLightbox
          photo={photos[lightboxIndex]}
          onClose={closeLightbox}
          onPrev={lightboxPrev}
          onNext={lightboxNext}
          hasPrev={lightboxIndex > 0}
          hasNext={lightboxIndex < photos.length - 1}
          returnFocusTo={opener}
        />
      )}
    </>
  );
}
