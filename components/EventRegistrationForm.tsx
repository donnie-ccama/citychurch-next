'use client';

import { useState } from 'react';
import { Button } from '@ui-sdk/react/button';
import { Field, FieldError, FieldLabel } from '@ui-sdk/react/field';
import { Input } from '@ui-sdk/react/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
} from '@ui-sdk/react/select';
import { Textarea } from '@ui-sdk/react/textarea';
import { readError } from '@/lib/form-error';

const FALLBACK_ERROR =
  'We could not send your form. Call (806) 371-0089 or email info@citykid.me.';

const peopleOptions = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => ({
  value: String(n),
  label: `${n} ${n === 1 ? 'person' : 'people'}`,
}));

interface EventRegistrationFormProps {
  eventSlug: string;
  eventTitle: string;
}

export default function EventRegistrationForm({
  eventSlug,
  eventTitle,
}: EventRegistrationFormProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [numPeople, setNumPeople] = useState('1');
  const [comments, setComments] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess(false);

    try {
      const res = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventSlug,
          eventTitle,
          name,
          email,
          phone,
          numPeople: parseInt(numPeople, 10),
          comments,
        }),
      });

      if (res.ok) {
        setSuccess(true);
        setName('');
        setEmail('');
        setPhone('');
        setNumPeople('1');
        setComments('');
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
    <form onSubmit={handleSubmit} className="event-form reveal">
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

      <Field name="phone">
        <FieldLabel>
          Phone <span className="event-form-optional">(optional)</span>
        </FieldLabel>
        <Input
          type="tel"
          autoComplete="tel"
          placeholder="(555) 123-4567"
          value={phone}
          onValueChange={setPhone}
        />
      </Field>

      <Field name="numPeople">
        <FieldLabel>Number of People</FieldLabel>
        <Select
          items={peopleOptions}
          value={numPeople}
          onValueChange={(value) => setNumPeople(String(value))}
        >
          <SelectTrigger>
            <SelectValue />
            <svg
              aria-hidden="true"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </SelectTrigger>
          <SelectContent>
            {peopleOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
                <SelectItemIndicator>&#10003;</SelectItemIndicator>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      <Field name="comments">
        <FieldLabel>
          Comments <span className="event-form-optional">(optional)</span>
        </FieldLabel>
        <Textarea
          rows={3}
          placeholder="Anything we should know?"
          value={comments}
          onValueChange={setComments}
        />
      </Field>

      <Button type="submit" data-variant="solid" disabled={loading}>
        {loading ? 'Registering...' : 'Register'}
      </Button>

      <p role="alert" className="event-form-error">
        {error}
      </p>
      <p role="status" className="event-form-success">
        {success && (
          <>
            <strong>You&apos;re registered!</strong>
            <span>
              We&apos;re looking forward to seeing you at {eventTitle}. We&apos;ll be in touch soon.
            </span>
          </>
        )}
      </p>
    </form>
  );
}
