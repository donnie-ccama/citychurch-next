'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@ui-sdk/react/button';
import { Field, FieldError, FieldLabel } from '@ui-sdk/react/field';
import { Input } from '@ui-sdk/react/input';
import {
  PasswordInput,
  PasswordInputControl,
  PasswordInputToggle,
} from '@ui-sdk/react/password-input';
import { createSupabaseBrowser } from '@/lib/supabase-browser';
import { DTK_COPY } from '@/lib/dtk/i18n';
import { dtkPath, type DtkLang } from '@/lib/dtk/pages';
import DtkEyeIcon from '@/components/DtkEyeIcon';
import DtkLanguageSwitch from '@/components/DtkLanguageSwitch';
import '@/app/discipleship/dtk.css';

export default function DtkLoginForm({ lang }: { lang: DtkLang }) {
  const copy = DTK_COPY[lang];
  const router = useRouter();
  const [supabase] = useState(createSupabaseBrowser);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    setIsLoading(true);

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (signInError) {
      setError(
        copy.loginFailed === null
          ? signInError.message
          : signInError.code === 'invalid_credentials'
            ? copy.loginFailed
            : copy.formGenericError
      );
      setIsLoading(false);
      return;
    }

    router.replace(dtkPath(lang, 'index'));
    router.refresh();
  }

  async function handleForgotPassword() {
    setError('');
    setMessage('');
    if (!email.trim()) {
      setError(copy.forgotNeedEmail);
      return;
    }
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}${dtkPath(lang, 'set-password')}`,
    });
    if (resetError) {
      setError(lang === 'es' ? copy.formGenericError : resetError.message);
      return;
    }
    setMessage(copy.forgotSent);
  }

  return (
    <div lang={lang} className="dtk-auth">
      <DtkLanguageSwitch lang={lang} page="login" />
      <h1>{copy.loginTitle}</h1>
      <form onSubmit={handleSubmit} className="dtk-form">
        <Field name="email">
          <FieldLabel>{copy.formEmail}</FieldLabel>
          <Input
            type="email"
            required
            autoComplete="email"
            value={email}
            onValueChange={setEmail}
          />
          <FieldError match="valueMissing">{copy.errEmail}</FieldError>
          <FieldError match="typeMismatch">{copy.errEmail}</FieldError>
        </Field>
        <Field name="password">
          <FieldLabel>{copy.loginPassword}</FieldLabel>
          <PasswordInput
            required
            autoComplete="current-password"
            value={password}
            onValueChange={setPassword}
          >
            <PasswordInputControl />
            <PasswordInputToggle aria-label={copy.showPassword}>
              <DtkEyeIcon />
            </PasswordInputToggle>
          </PasswordInput>
          <FieldError match="valueMissing">{copy.errPassword}</FieldError>
        </Field>
        <p role="alert" className="dtk-form-error">
          {error}
        </p>
        <p role="status" className="dtk-form-status">
          {message}
        </p>
        <Button type="submit" data-variant="solid" disabled={isLoading}>
          {isLoading ? copy.loginSigningIn : copy.logIn}
        </Button>
        <Button type="button" className="dtk-form-link" onClick={handleForgotPassword}>
          {copy.forgotPassword}
        </Button>
      </form>
    </div>
  );
}
