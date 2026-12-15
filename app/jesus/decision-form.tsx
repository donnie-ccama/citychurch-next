'use client';

import { useRef, useState, type FormEvent } from 'react';

type DecisionType = 'SALVATION' | 'PASTOR_QUESTION';
type Status = 'idle' | 'sending' | 'sent';

const COPY: Record<DecisionType, { eyebrow: string; title: string; lede: string; done: string }> = {
  SALVATION: {
    eyebrow: 'You said yes',
    title: 'Welcome to the family of God.',
    lede: 'We are so glad. Tell us how to reach you, and a pastor from Citychurch will call you to pray with you and help you take your next step.',
    done: 'We are so glad you told us. A pastor from Citychurch will contact you soon.',
  },
  PASTOR_QUESTION: {
    eyebrow: 'Ask anything',
    title: 'Your question for the Pastor.',
    lede: 'No question is too small. Type it below and tell us how to reach you. A pastor from Citychurch will contact you soon.',
    done: 'Your question is with our pastors. One of them will contact you soon.',
  },
};

function GiftIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
      <path d="M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7S10.5 3 8 3.5 6.5 7 12 7Zm0 0s1.5-4 4-3.5S17.5 7 12 7Z" />
    </svg>
  );
}

function QuestionIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 5h16v11H9l-5 4zM9.5 9a2.5 2.5 0 1 1 3.3 2.4c-.5.2-.8.6-.8 1.1M12 14.5h.01" />
    </svg>
  );
}

export function DecisionForm() {
  const [choice, setChoice] = useState<DecisionType | null>(null);
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState('');
  const [firstName, setFirstName] = useState('');
  const formSection = useRef<HTMLElement>(null);

  const choose = (next: DecisionType) => {
    setChoice(next);
    setError('');
    requestAnimationFrame(() => formSection.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!choice) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setStatus('sending');
    setError('');
    try {
      const response = await fetch('/api/decision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...fields, requestType: choice }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(body.error ?? 'We could not send your form. Please try again.');
        setStatus('idle');
        return;
      }
      setFirstName(String(fields.fullName ?? '').trim().split(/\s+/)[0] ?? '');
      setStatus('sent');
      requestAnimationFrame(() => formSection.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    } catch {
      setError('We could not send your form. Check your connection and try again.');
      setStatus('idle');
    }
  };

  const copy = choice ? COPY[choice] : null;

  return (
    <>
      <section className="wm-night dc-hero" aria-labelledby="dc-title">
        <div className="dc-hero-inner">
          <div className="wm-ornament" aria-hidden="true" />
          <h1 id="dc-title" className="wm-title dc-title">
            <span>The Best Gift</span>
          </h1>
          <p className="wm-subtitle">God’s gift of forgiveness</p>
          <p className="dc-lede">
            At Christmas, God gave us Jesus. Jesus came to forgive us and bring us home to God. This gift is free. You
            only need to receive it.
          </p>
          <blockquote className="dc-verse">
            <p>
              “For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should
              not perish, but have everlasting life.”
            </p>
            <cite>John 3:16</cite>
          </blockquote>
          <div className="dc-choices">
            <button
              type="button"
              className="wm-pill dc-choice"
              aria-pressed={choice === 'SALVATION'}
              onClick={() => choose('SALVATION')}
            >
              <GiftIcon />
              I wish to receive God’s gift of forgiveness.
            </button>
            <button
              type="button"
              className="wm-link-light dc-choice-link"
              aria-pressed={choice === 'PASTOR_QUESTION'}
              onClick={() => choose('PASTOR_QUESTION')}
            >
              <QuestionIcon />
              I have a question for the Pastor.
            </button>
          </div>
        </div>
      </section>

      {choice && copy ? (
        <section ref={formSection} className="wm-paper wm-section dc-form-section" aria-labelledby="dc-form-title">
          <div className="wm-wrap dc-form-wrap">
            {status === 'sent' ? (
              <div className="dc-done" role="status">
                <div className="wm-ornament" aria-hidden="true" />
                <h2 id="dc-form-title" className="wm-h2">
                  Thank you{firstName ? `, ${firstName}` : ''}.
                </h2>
                <p className="wm-lede">{copy.done}</p>
                <p className="wm-meta">Merry Christmas from all of us at Citychurch.</p>
              </div>
            ) : (
              <>
                <p className="wm-eyebrow">{copy.eyebrow}</p>
                <h2 id="dc-form-title" className="wm-h2">
                  {copy.title}
                </h2>
                <p className="wm-lede dc-form-lede">{copy.lede}</p>
                <form className="dc-form" onSubmit={submit} noValidate={false}>
                  {choice === 'PASTOR_QUESTION' ? (
                    <label className="dc-field dc-field-wide">
                      <span>Your question</span>
                      <textarea name="question" rows={4} required maxLength={4000} />
                    </label>
                  ) : null}
                  <label className="dc-field dc-field-wide">
                    <span>Full name</span>
                    <input name="fullName" autoComplete="name" required maxLength={200} />
                  </label>
                  <label className="dc-field">
                    <span>Phone</span>
                    <input name="phone" type="tel" autoComplete="tel" inputMode="tel" required maxLength={40} />
                  </label>
                  <label className="dc-field">
                    <span>Email</span>
                    <input name="email" type="email" autoComplete="email" required maxLength={200} />
                  </label>
                  <label className="dc-field dc-field-wide">
                    <span>Street address</span>
                    <input name="street" autoComplete="street-address" required maxLength={200} />
                  </label>
                  <label className="dc-field">
                    <span>City</span>
                    <input name="city" autoComplete="address-level2" required maxLength={100} />
                  </label>
                  <div className="dc-field-pair">
                    <label className="dc-field">
                      <span>State</span>
                      <input name="state" autoComplete="address-level1" required maxLength={50} defaultValue="TX" />
                    </label>
                    <label className="dc-field">
                      <span>ZIP</span>
                      <input name="postalCode" autoComplete="postal-code" inputMode="numeric" required maxLength={20} />
                    </label>
                  </div>
                  <input className="dc-honeypot" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
                  {error ? (
                    <p className="dc-error" role="alert">
                      {error}
                    </p>
                  ) : null}
                  <div className="dc-field-wide">
                    <button type="submit" className="wm-pill wm-pill-night" disabled={status === 'sending'}>
                      {status === 'sending' ? 'Sending…' : 'Send to Citychurch'}
                    </button>
                    <p className="wm-meta dc-privacy">Only our pastors see what you send.</p>
                  </div>
                </form>
              </>
            )}
          </div>
        </section>
      ) : null}
    </>
  );
}
