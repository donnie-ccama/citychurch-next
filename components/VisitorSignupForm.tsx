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
import { readError } from '@/lib/form-error';

const FALLBACK_ERROR =
  'We could not send your form. Call (806) 371-0089 or email info@citykid.me.';

const visitTypeOptions = [
  { value: 'general', label: "I'm planning to visit in person" },
  { value: 'volunteer', label: "I'd like to volunteer" },
  { value: 'family', label: "I'm interested for my family" },
  { value: 'online', label: 'Just learning more online' },
];

export default function VisitorSignupForm() {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [visitType, setVisitType] = useState('general');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess(false);

    try {
      const res = await fetch('/api/visitors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstName, lastName, email, phone, visitType }),
      });

      if (res.ok) {
        setSuccess(true);
        setFirstName('');
        setLastName('');
        setEmail('');
        setPhone('');
        setVisitType('general');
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
    <form onSubmit={handleSubmit} className="visitor-form reveal">
      <div className="visitor-form-names">
        <Field name="firstName">
          <FieldLabel>First Name</FieldLabel>
          <Input
            required
            autoComplete="given-name"
            placeholder="First name"
            value={firstName}
            onValueChange={setFirstName}
          />
          <FieldError match="valueMissing">Enter your first name.</FieldError>
        </Field>
        <Field name="lastName">
          <FieldLabel>Last Name</FieldLabel>
          <Input
            required
            autoComplete="family-name"
            placeholder="Last name"
            value={lastName}
            onValueChange={setLastName}
          />
          <FieldError match="valueMissing">Enter your last name.</FieldError>
        </Field>
      </div>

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
          Phone <span className="visitor-form-optional">(optional)</span>
        </FieldLabel>
        <Input
          type="tel"
          autoComplete="tel"
          placeholder="(555) 123-4567"
          value={phone}
          onValueChange={setPhone}
        />
      </Field>

      <Field name="visitType">
        <FieldLabel>How can we help?</FieldLabel>
        <Select
          items={visitTypeOptions}
          value={visitType}
          onValueChange={(value) => setVisitType(String(value))}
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
            {visitTypeOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
                <SelectItemIndicator>&#10003;</SelectItemIndicator>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      <Button type="submit" data-variant="solid" disabled={loading}>
        {loading ? 'Submitting...' : 'Count Me In'}
      </Button>

      <p role="alert" className="visitor-form-error">
        {error}
      </p>
      <p role="status" className="visitor-form-success">
        {success && (
          <>
            <strong>Welcome to Citychurch!</strong>
            <span>We&apos;re so glad you&apos;re here. You&apos;ll hear from us soon.</span>
          </>
        )}
      </p>
    </form>
  );
}
