'use client';

import { useState } from 'react';
import { Button } from '@ui-sdk/react/button';
import { Field, FieldLabel } from '@ui-sdk/react/field';
import { Input } from '@ui-sdk/react/input';
import {
  Toast,
  ToastDescription,
  ToastRegion,
  ToastTitle,
  createToaster,
} from '@ui-sdk/react/toast';
import { readError } from '@/lib/form-error';

const FALLBACK_ERROR =
  'We could not save your share. Call (806) 371-0089 or email info@citykid.me.';

interface SocialShareProps {
  title: string;
  slug: string;
}

export default function SocialShare({ title, slug }: SocialShareProps) {
  const [toaster] = useState(() => createToaster());
  const [showHandlePrompt, setShowHandlePrompt] = useState(false);
  const [lastPlatform, setLastPlatform] = useState('');
  const [handle, setHandle] = useState('');
  const [thanks, setThanks] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const getArticleUrl = () => `${window.location.origin}/blog/${slug}`;

  // Returns an error text, or an empty string when the share was saved.
  const logShare = async (platform: string, socialHandle?: string) => {
    try {
      const res = await fetch('/api/blog-share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          slug,
          platform,
          handle: socialHandle || '',
        }),
      });
      if (res.ok) return '';
      return await readError(res, FALLBACK_ERROR);
    } catch {
      return FALLBACK_ERROR;
    }
  };

  const copyLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      toaster('Link copied');
    } catch {
      toaster.error('We could not copy the link', {
        description: `Copy it by hand: ${url}`,
      });
    }
  };

  const handleShare = (platform: string) => {
    const url = getArticleUrl();
    const encodedUrl = encodeURIComponent(url);

    switch (platform) {
      case 'Facebook':
        window.open(
          `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
          '_blank',
          'width=600,height=400'
        );
        break;
      case 'LinkedIn':
        window.open(
          `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
          '_blank',
          'width=600,height=400'
        );
        break;
      case 'Copy Link':
        void copyLink(url);
        break;
    }

    setLastPlatform(platform);
    setShowHandlePrompt(true);
    setHandle('');
    setThanks(false);
    setError('');
  };

  const handleSubmitHandle = async () => {
    if (!handle.trim()) return;
    setSubmitting(true);
    setError('');
    const failure = await logShare(lastPlatform, handle.trim());
    setSubmitting(false);
    if (failure) {
      setError(failure);
      return;
    }
    setThanks(true);
    setShowHandlePrompt(false);
  };

  const handleSkip = async () => {
    setError('');
    const failure = await logShare(lastPlatform);
    if (failure) {
      setError(failure);
      return;
    }
    setShowHandlePrompt(false);
  };

  const platforms = [
    {
      name: 'Facebook',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
        </svg>
      ),
    },
    {
      name: 'LinkedIn',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
          <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
        </svg>
      ),
    },
    {
      name: 'Copy Link',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
          <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
        </svg>
      ),
    },
  ];

  return (
    <div className="social-share">
      <div className="social-share-row">
        <p className="social-share-label">Share this story</p>
        <div className="social-share-buttons">
          {platforms.map((platform) => (
            <Button
              key={platform.name}
              type="button"
              data-variant="outline"
              aria-label={platform.name === 'Copy Link' ? 'Copy link' : `Share on ${platform.name}`}
              onClick={() => handleShare(platform.name)}
            >
              {platform.icon}
            </Button>
          ))}
        </div>
      </div>

      {showHandlePrompt && (
        <div className="social-share-prompt">
          <p className="social-share-prompt-title">Shared this article?</p>
          <Field name="handle">
            <FieldLabel>
              Your {lastPlatform === 'Copy Link' ? 'social media' : lastPlatform} handle
            </FieldLabel>
            <Input
              placeholder="@yourhandle"
              value={handle}
              onValueChange={setHandle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleSubmitHandle();
                }
              }}
            />
          </Field>
          <div className="social-share-actions">
            <Button
              type="button"
              data-variant="solid"
              onClick={handleSubmitHandle}
              disabled={submitting || !handle.trim()}
            >
              {submitting ? 'Sending...' : 'Submit handle'}
            </Button>
            <Button type="button" data-variant="ghost" onClick={handleSkip}>
              Skip
            </Button>
          </div>
        </div>
      )}

      <p role="alert" className="social-share-error">
        {error}
      </p>
      <p role="status" className="social-share-thanks">
        {thanks ? 'Thank you for sharing!' : ''}
      </p>

      <ToastRegion toaster={toaster}>
        {() => (
          <Toast>
            <div data-slot="stack">
              <ToastTitle />
              <ToastDescription />
            </div>
          </Toast>
        )}
      </ToastRegion>
    </div>
  );
}
