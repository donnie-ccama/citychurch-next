'use client';

import { useState } from 'react';
import { Button } from '@ui-sdk/react/button';
import { Field, FieldError, FieldLabel } from '@ui-sdk/react/field';
import { Input } from '@ui-sdk/react/input';
import { Textarea } from '@ui-sdk/react/textarea';

const FALLBACK_ERROR =
  'We could not send your message. Call (806) 371-0089 or email info@citykid.me.';

async function readError(res: Response): Promise<string> {
  try {
    const body = await res.json();
    if (typeof body?.error === 'string' && body.error) return body.error;
  } catch {
    // The body is not JSON. Use the fallback.
  }
  return FALLBACK_ERROR;
}

export default function ContactForm() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess(false);

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, message }),
      });

      if (res.ok) {
        setSuccess(true);
        setName('');
        setEmail('');
        setMessage('');
      } else {
        setError(await readError(res));
      }
    } catch {
      setError(FALLBACK_ERROR);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="contact-form reveal">
      <Field name="name">
        <FieldLabel>Name</FieldLabel>
        <Input
          required
          autoComplete="name"
          placeholder="Your name"
          value={name}
          onValueChange={setName}
        />
        <FieldError match="valueMissing">Enter your name.</FieldError>
      </Field>

      <Field name="email">
        <FieldLabel>Email</FieldLabel>
        <Input
          type="email"
          required
          autoComplete="email"
          placeholder="your@email.com"
          value={email}
          onValueChange={setEmail}
        />
        <FieldError match="valueMissing">Enter your email address.</FieldError>
        <FieldError match="typeMismatch">
          Enter an email address like name@example.com.
        </FieldError>
      </Field>

      <Field name="message">
        <FieldLabel>Message</FieldLabel>
        <Textarea
          required
          rows={5}
          placeholder="Tell us more..."
          value={message}
          onValueChange={setMessage}
        />
        <FieldError match="valueMissing">Enter a message.</FieldError>
      </Field>

      <Button type="submit" data-variant="solid" disabled={loading}>
        {loading ? 'Sending...' : 'Send Message'}
      </Button>

      {error && (
        <p role="alert" className="contact-form-error">
          {error}
        </p>
      )}
      {success && (
        <p role="status" className="contact-form-success">
          We&apos;ve received your message! We&apos;ll get back to you soon.
        </p>
      )}
    </form>
  );
}
