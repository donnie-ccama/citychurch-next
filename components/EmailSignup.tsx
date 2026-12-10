'use client';

import { useState } from 'react';
import { Button } from '@ui-sdk/react/button';
import { Field, FieldLabel } from '@ui-sdk/react/field';
import { Input } from '@ui-sdk/react/input';
import { readError } from '@/lib/form-error';

const FALLBACK_ERROR =
  'We could not sign you up. Call (806) 371-0089 or email info@citykid.me.';

interface EmailSignupProps {
  variant?: 'inline' | 'stacked' | 'footer';
  heading?: string;
  subtext?: string;
  tag?: string;
}

export default function EmailSignup({
  variant = 'stacked',
  heading = 'Stay Connected',
  subtext = 'Get stories of impact, ministry updates, and ways to help — delivered to your inbox.',
  tag = 'website-signup-2026',
}: EmailSignupProps) {
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const isInline = variant === 'inline';
  const isFooter = variant === 'footer';

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!email) return;

    setLoading(true);
    setError('');
    setSuccess(false);

    try {
      const res = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, firstName, tag }),
      });

      if (res.ok) {
        setSuccess(true);
        setEmail('');
        setFirstName('');
      } else {
        setError(await readError(res, FALLBACK_ERROR));
      }
    } catch {
      setError(FALLBACK_ERROR);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`email-signup${isFooter ? ' email-signup-footer' : ''}`}>
      {!isFooter && heading && (
        <h3 className={`email-signup-heading${isInline ? ' email-signup-heading-inline' : ''}`}>
          {heading}
        </h3>
      )}
      {!isFooter && subtext && <p className="email-signup-subtext">{subtext}</p>}
      {isFooter && <h2 className="footer-heading">Join Our Email List</h2>}

      <form
        onSubmit={handleSubmit}
        className={`email-signup-form${isInline ? ' email-signup-form-inline' : ''}`}
      >
        {!isFooter && (
          <Field name="firstName">
            <FieldLabel className="email-signup-label">First name</FieldLabel>
            <Input
              autoComplete="given-name"
              placeholder="First name"
              value={firstName}
              onValueChange={setFirstName}
            />
          </Field>
        )}
        <div className="email-signup-row">
          <Field name="email">
            <FieldLabel className="email-signup-label">Email</FieldLabel>
            <Input
              type="email"
              required
              autoComplete="email"
              placeholder={isFooter ? 'Your email' : 'Email address'}
              value={email}
              onValueChange={setEmail}
            />
          </Field>
          <Button type="submit" data-variant="solid" disabled={loading}>
            {loading ? 'Joining...' : isFooter ? 'Join' : 'Join the List'}
          </Button>
        </div>
      </form>

      <p role="alert" className="email-signup-error">
        {error}
      </p>
      <p role="status" className="email-signup-success">
        {success && (
          <>
            <strong>Almost done.</strong>
            <span>Check your email to confirm your signup.</span>
          </>
        )}
      </p>
    </div>
  );
}
