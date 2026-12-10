'use client';

import { useEffect, useRef, useState } from 'react';
import { Toggle, ToggleIcon } from '@ui-sdk/react/toggle';

export default function ChristmasPartyHeroVideo() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPaused, setIsPaused] = useState(true);

  useEffect(() => {
    const reduceMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return;
    // Play only when motion is allowed. If the browser blocks it, onPause keeps the toggle true.
    void videoRef.current?.play()?.catch(() => {});
  }, []);

  function handlePausedChange(paused: boolean) {
    const video = videoRef.current;
    if (!video) return;
    if (paused) {
      video.pause();
    } else {
      void video.play()?.catch(() => {});
    }
  }

  return (
    <>
      <video
        ref={videoRef}
        className="christmas-party-hero-video"
        muted
        loop
        playsInline
        preload="metadata"
        aria-hidden="true"
        onPlay={() => setIsPaused(false)}
        onPause={() => setIsPaused(true)}
      >
        <source src="/videos/christmas-party-hero.webm" type="video/webm" />
        <source src="/videos/christmas-party-hero.mp4" type="video/mp4" />
      </video>
      <div className="hero-video-controls">
        <Toggle
          aria-label="Pause video"
          pressed={isPaused}
          onPressedChange={handlePausedChange}
        >
          <ToggleIcon>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {isPaused ? (
                <polygon points="7 4 19 12 7 20" />
              ) : (
                <path d="M8 5v14M16 5v14" />
              )}
            </svg>
          </ToggleIcon>
        </Toggle>
      </div>
    </>
  );
}
