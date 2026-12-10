'use client';

import { useState } from 'react';
import { Button } from '@ui-sdk/react/button';
import { Field, FieldError, FieldLabel } from '@ui-sdk/react/field';
import { Input } from '@ui-sdk/react/input';
import { Textarea } from '@ui-sdk/react/textarea';
import { DTK_COPY } from '@/lib/dtk/i18n';
import type { DtkLang } from '@/lib/dtk/pages';
import { readError } from '@/lib/form-error';
import '@/app/discipleship/dtk.css';

export default function DtkRequestForm({ lang, defaultEmail }: { lang: DtkLang; defaultEmail: string }) {
  const copy = DTK_COPY[lang];
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setState('sending');

    try {
      const res = await fetch('/api/discipleship/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))),
      });
      if (res.ok) {
        setState('sent');
        return;
      }
      setError(await readError(res, copy.formGenericError));
    } catch {
      setError(copy.formGenericError);
    }
    setState('idle');
  }

  if (state === 'sent') {
    return (
      <p role="status" className="dtk-form-sent">
        {copy.formReceived}
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="dtk-form">
      <input type="hidden" name="lang" value={lang} />
      <Field name="name">
        <FieldLabel>{copy.formName}</FieldLabel>
        <Input required maxLength={200} autoComplete="name" />
        <FieldError match="valueMissing">{copy.errName}</FieldError>
      </Field>
      <Field name="email">
        <FieldLabel>{copy.formEmail}</FieldLabel>
        <Input type="email" required defaultValue={defaultEmail} autoComplete="email" />
        <FieldError match="valueMissing">{copy.errEmail}</FieldError>
        <FieldError match="typeMismatch">{copy.errEmail}</FieldError>
      </Field>
      <Field name="note">
        <FieldLabel>{copy.formNote}</FieldLabel>
        <Textarea rows={3} maxLength={2000} />
      </Field>
      {/* Honeypot: hidden from people, filled in by bots. */}
      <div aria-hidden="true" className="dtk-form-honeypot">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <p role="alert" className="dtk-form-error">
        {error}
      </p>
      <Button type="submit" data-variant="solid" disabled={state === 'sending'}>
        {state === 'sending' ? copy.formSending : copy.formSubmit}
      </Button>
    </form>
  );
}
