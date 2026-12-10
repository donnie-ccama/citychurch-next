'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createBrowserClient } from '@supabase/ssr';
import { Button } from '@ui-sdk/react/button';
import { Field, FieldError, FieldLabel } from '@ui-sdk/react/field';
import {
  PasswordInput,
  PasswordInputControl,
  PasswordInputToggle,
} from '@ui-sdk/react/password-input';
import { DTK_COPY } from '@/lib/dtk/i18n';
import { dtkPath, type DtkLang } from '@/lib/dtk/pages';
import DtkEyeIcon from '@/components/DtkEyeIcon';
import '@/app/discipleship/dtk.css';

// Invite links arrive with tokens in the URL hash (#access_token=...).
// Password-reset links arrive with ?code=... . The default browser client
// rejects hash tokens, so this page turns off auto-detection and reads both.
function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { isSingleton: false, auth: { detectSessionInUrl: false } }
  );
}

export default function DtkSetPasswordForm({ lang }: { lang: DtkLang }) {
  const copy = DTK_COPY[lang];
  const router = useRouter();
  const [supabase] = useState(createClient);
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    // Links are one-time use. StrictMode runs effects twice in dev.
    if (started.current) return;
    started.current = true;
    async function startSession() {
      const hash = new URLSearchParams(window.location.hash.slice(1));
      const code = new URLSearchParams(window.location.search).get('code');
      const accessToken = hash.get('access_token');
      const refreshToken = hash.get('refresh_token');

      const usingHash = Boolean(accessToken && refreshToken);
      const result =
        accessToken && refreshToken
          ? await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken })
          : code
            ? await supabase.auth.exchangeCodeForSession(code)
            : null;

      if (!result || result.error) {
        setError(!usingHash && code ? copy.setResetLink : copy.setExpired);
        return;
      }

      // Drop the tokens from the address bar.
      window.history.replaceState(null, '', window.location.pathname);
      setError('');
      setReady(true);
    }
    startSession();
  }, [supabase, copy]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError(copy.setTooShort);
      return;
    }
    setIsLoading(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (updateError) {
      setError(lang === 'es' ? copy.formGenericError : updateError.message);
      setIsLoading(false);
      return;
    }
    router.replace(dtkPath(lang, 'index'));
    router.refresh();
  }

  return (
    <div lang={lang} className="dtk-auth">
      <h1>{copy.setTitle}</h1>
      {!ready && !error && <p>{copy.setChecking}</p>}
      <p role="alert" className="dtk-form-error">
        {error}
      </p>
      {ready && (
        <form onSubmit={handleSubmit} className="dtk-form">
          <Field name="password">
            <FieldLabel>{copy.setNewPassword}</FieldLabel>
            <PasswordInput
              required
              autoComplete="new-password"
              value={password}
              onValueChange={setPassword}
            >
              <PasswordInputControl minLength={8} />
              <PasswordInputToggle aria-label={copy.showPassword}>
                <DtkEyeIcon />
              </PasswordInputToggle>
            </PasswordInput>
            <FieldError match="valueMissing">{copy.errPassword}</FieldError>
            <FieldError match="tooShort">{copy.setTooShort}</FieldError>
          </Field>
          <Button type="submit" data-variant="solid" disabled={isLoading}>
            {isLoading ? copy.setSaving : copy.setSave}
          </Button>
        </form>
      )}
    </div>
  );
}
