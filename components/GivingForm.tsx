'use client';

import { useId, useMemo, useState } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from '@stripe/react-stripe-js';
import { Button } from '@ui-sdk/react/button';
import { Field, FieldLabel } from '@ui-sdk/react/field';
import { NumberInput, NumberInputControl, NumberInputGroup } from '@ui-sdk/react/number-input';
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from '@ui-sdk/react/segmented-control';
import { readError } from '@/lib/form-error';
import {
  DOLLARS_PER_CHILD,
  GIVING_LEVELS,
  MAX_CUSTOM_DOLLARS,
  MIN_CUSTOM_DOLLARS,
  formatDollars,
  type GivingChoice,
  type GivingFrequency,
} from '@/lib/giving';

const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
const stripePromise = publishableKey ? loadStripe(publishableKey) : null;

const FALLBACK_ERROR =
  'We could not start your gift. Call (806) 371-0089 or email info@citykid.me.';

const CUSTOM = 'custom';

type Selection = { kind: 'level'; children: number } | { kind: 'custom' };

function choiceFromState(
  frequency: GivingFrequency,
  selection: Selection,
  customDollars: number | null
): GivingChoice | null {
  if (selection.kind === 'level') {
    return { frequency, children: selection.children };
  }
  const dollars = customDollars ?? Number.NaN;
  if (!Number.isFinite(dollars) || dollars < MIN_CUSTOM_DOLLARS || dollars > MAX_CUSTOM_DOLLARS) {
    return null;
  }
  return { frequency, amountCents: Math.round(dollars * 100) };
}

function amountCents(choice: GivingChoice) {
  return 'children' in choice ? choice.children * DOLLARS_PER_CHILD * 100 : choice.amountCents;
}

export default function GivingForm() {
  const headingId = useId();
  const [frequency, setFrequency] = useState<GivingFrequency>('once');
  const [selection, setSelection] = useState<Selection>({ kind: 'level', children: 1 });
  const [customDollars, setCustomDollars] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [checkout, setCheckout] = useState<{ choice: GivingChoice; clientSecret: string } | null>(null);

  const choice = useMemo(
    () => choiceFromState(frequency, selection, customDollars),
    [frequency, selection, customDollars]
  );

  const submitLabel = choice
    ? `Give ${formatDollars(amountCents(choice))}${frequency === 'monthly' ? ' a month' : ''}`
    : 'Give';

  async function startCheckout(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (!choice) {
      setError(`Enter an amount between $${MIN_CUSTOM_DOLLARS} and $${MAX_CUSTOM_DOLLARS.toLocaleString('en-US')}.`);
      return;
    }
    if (!stripePromise) {
      setError('Online giving is not set up yet. Check back soon.');
      return;
    }
    setPending(true);
    try {
      const response = await fetch('/api/donate/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(choice),
      });
      if (!response.ok) {
        setError(await readError(response, FALLBACK_ERROR));
        return;
      }
      const data = (await response.json()) as { clientSecret?: string };
      if (!data.clientSecret) {
        setError(FALLBACK_ERROR);
        return;
      }
      setCheckout({ choice, clientSecret: data.clientSecret });
    } catch {
      setError(FALLBACK_ERROR);
    } finally {
      setPending(false);
    }
  }

  if (checkout && stripePromise) {
    const childCount = 'children' in checkout.choice ? checkout.choice.children : null;
    return (
      <section className="giving-card giving-card-checkout" aria-labelledby={headingId}>
        <div className="giving-checkout-head">
          <h2 id={headingId} className="giving-card-title">
            {formatDollars(amountCents(checkout.choice))}
            {checkout.choice.frequency === 'monthly' ? ' a month' : ''}
            {childCount ? ` for ${childCount === 1 ? 'one child' : `${childCount} children`}` : ''}
          </h2>
          <Button className="giving-change" onClick={() => setCheckout(null)}>
            Change amount
          </Button>
        </div>
        <div className="giving-checkout-frame">
          <EmbeddedCheckoutProvider
            key={checkout.clientSecret}
            stripe={stripePromise}
            options={{ clientSecret: checkout.clientSecret }}
          >
            <EmbeddedCheckout />
          </EmbeddedCheckoutProvider>
        </div>
      </section>
    );
  }

  return (
    <form className="giving-card" aria-labelledby={headingId} onSubmit={startCheckout} noValidate>
      <h2 id={headingId} className="giving-card-title">
        Choose your gift
      </h2>

      <SegmentedControl
        className="giving-frequency"
        aria-label="How often"
        value={frequency}
        onValueChange={(next) => {
          if (next === 'once' || next === 'monthly') setFrequency(next);
        }}
      >
        <SegmentedControlIndicator />
        <SegmentedControlItem value="once">One time</SegmentedControlItem>
        <SegmentedControlItem value="monthly">Every month</SegmentedControlItem>
      </SegmentedControl>

      <SegmentedControl
        className="giving-levels"
        aria-label="How many children"
        value={selection.kind === 'level' ? String(selection.children) : CUSTOM}
        onValueChange={(next) => {
          if (next === CUSTOM) setSelection({ kind: 'custom' });
          else if (next) setSelection({ kind: 'level', children: Number(next) });
        }}
      >
        {GIVING_LEVELS.map((level) => (
          <SegmentedControlItem key={level.children} value={String(level.children)}>
            <span className="giving-level-amount">
              {formatDollars(level.children * DOLLARS_PER_CHILD * 100)}
            </span>
            <span className="giving-level-label">{level.label}</span>
          </SegmentedControlItem>
        ))}
        <SegmentedControlItem value={CUSTOM}>
          <span className="giving-level-label">Another amount</span>
        </SegmentedControlItem>
      </SegmentedControl>

      <Field className="giving-custom" data-selected={selection.kind === 'custom' ? 'true' : undefined}>
        <FieldLabel>Amount in dollars</FieldLabel>
        <NumberInput
          step={0.01}
          format={{ style: 'currency', currency: 'USD' }}
          value={customDollars}
          onValueChange={(next) => {
            setSelection({ kind: 'custom' });
            setCustomDollars(next);
          }}
        >
          <NumberInputGroup>
            <NumberInputControl placeholder="$50" onFocus={() => setSelection({ kind: 'custom' })} />
          </NumberInputGroup>
        </NumberInput>
      </Field>

      <p role="alert" className="giving-error">
        {error}
      </p>

      <Button type="submit" data-variant="solid" className="giving-submit" disabled={pending}>
        {pending ? 'One moment…' : submitLabel}
      </Button>

      <p className="giving-fine-print">
        Secure payment by Stripe. Cards, Apple Pay, Google Pay, and bank transfer.
        {frequency === 'monthly' ? ' Cancel any time.' : ''}
      </p>
    </form>
  );
}
