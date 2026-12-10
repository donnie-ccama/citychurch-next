'use client';

import { Suspense, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@ui-sdk/react/button';
import { Field, FieldError, FieldLabel } from '@ui-sdk/react/field';
import { Input } from '@ui-sdk/react/input';
import {
  PasswordInput,
  PasswordInputControl,
  PasswordInputToggle,
} from '@ui-sdk/react/password-input';
import { safeReturnPath } from '@/lib/christmas-return-path';
import { createSupabaseBrowser } from '@/lib/supabase-browser';
import DtkEyeIcon from '@/components/DtkEyeIcon';
import './admin-login.css';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [supabase] = useState(createSupabaseBrowser);

  const initialError =
    searchParams.get('error') === 'unauthorized'
      ? 'This account does not have admin access.'
      : '';

  const redirectTo = safeReturnPath(searchParams.get('redirect'));

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(initialError);
  const [isLoading, setIsLoading] = useState(false);
  const inFlight = useRef(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    setError('');
    setIsLoading(true);

    let succeeded = false;
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError) {
        setError(signInError.message);
        return;
      }

      // Full reload so the middleware re-evaluates with the fresh cookie.
      router.replace(redirectTo);
      router.refresh();
      succeeded = true;
    } catch {
      setError('Sign-in failed. Try again.');
    } finally {
      if (!succeeded) {
        setIsLoading(false);
        inFlight.current = false;
      }
    }
  };

  return (
    <div className="admin-login">
      <div className="admin-login-inner">
        <div className="admin-login-brand">
          <h1>Citychurch</h1>
          <p>Admin Panel</p>
        </div>

        <div className="admin-login-card">
          <h2>Sign In</h2>

          <p role="alert" className="admin-login-error">
            {error}
          </p>
          <form onSubmit={handleSubmit} className="admin-login-form">
            <Field name="email">
              <FieldLabel>Email address</FieldLabel>
              <Input
                type="email"
                required
                autoComplete="email"
                value={email}
                onValueChange={setEmail}
              />
              <FieldError match="valueMissing">Enter your email address.</FieldError>
              <FieldError match="typeMismatch">Enter a valid email address.</FieldError>
            </Field>
            <Field name="password">
              <FieldLabel>Password</FieldLabel>
              <PasswordInput
                required
                autoComplete="current-password"
                value={password}
                onValueChange={setPassword}
              >
                <PasswordInputControl />
                <PasswordInputToggle aria-label="Show password">
                  <DtkEyeIcon />
                </PasswordInputToggle>
              </PasswordInput>
              <FieldError match="valueMissing">Enter your password.</FieldError>
            </Field>
            <Button
              type="submit"
              data-variant="solid"
              disabled={isLoading}
              focusableWhenDisabled
              aria-busy={isLoading || undefined}
            >
              {isLoading ? 'Signing in…' : 'Sign In'}
            </Button>
          </form>
        </div>

        <div className="admin-login-back">
          <Link href="/">← Back to website</Link>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
