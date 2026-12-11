'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '@ui-sdk/react/button';
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from '@ui-sdk/react/field';
import { Input } from '@ui-sdk/react/input';
import { Radio, RadioGroup, RadioIndicator } from '@ui-sdk/react/radio';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
} from '@ui-sdk/react/select';
import { Textarea } from '@ui-sdk/react/textarea';
import {
  CHRISTMAS_WAITLIST_PROMISE,
  type ChristmasBanquet,
  formatBanquetDate,
  formatPartySchedule,
  seatsAvailable,
} from '@/lib/christmas';
import { readError } from '@/lib/form-error';

const FALLBACK_ERROR =
  'We could not save your reservation. Call (806) 371-0089 or email info@citykid.me.';
const ATTENDANCE_ERROR =
  'Answer the question "Do you regularly attend a church?" before you reserve your place.';
const WAITLIST_CHOICE = 'waitlist';

interface ChristmasReservationFormProps {
  banquets: ChristmasBanquet[];
  location: string;
  usingPreviewData: boolean;
}

interface Confirmation {
  confirmationCode: string;
  status: 'confirmed' | 'waitlisted';
  contactName: string;
  guestCount: number;
  eventDate: string | null;
  doorsOpen: string | null;
  dinnerAt: string | null;
  endsAt: string | null;
  location: string;
}

interface FullParty {
  fullBanquetId: string;
  alternativeBanquetId: string | null;
}

type SubmitAction = 'form' | 'alternative' | 'waitlist';

const guestOptions = Array.from({ length: 8 }, (_, index) => index + 1).map((count) => ({
  value: String(count),
  label: `${count} ${count === 1 ? 'guest' : 'guests'}`,
}));

const attendanceOptions = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
];

const cardStyle: React.CSSProperties = {
  padding: 'clamp(1.5rem, 5vw, 2.5rem)',
  backgroundColor: 'var(--bg-card)',
  border: '1px solid var(--border-color)',
  borderRadius: '14px',
  boxShadow: '0 12px 34px rgba(54, 41, 35, 0.08)',
};

const eyebrowStyle: React.CSSProperties = {
  color: 'var(--accent)',
  fontSize: '0.75rem',
  fontWeight: 700,
  letterSpacing: '0.1em',
  textTransform: 'uppercase',
  marginBottom: '0.75rem',
};

const headingStyle: React.CSSProperties = {
  fontSize: 'clamp(1.65rem, 5vw, 2.25rem)',
  lineHeight: 1.15,
  letterSpacing: '-0.035em',
  marginBottom: '0.875rem',
};

const LOW_SEAT_THRESHOLD = 20;

function availabilityLabel(banquet: ChristmasBanquet): string {
  const available = seatsAvailable(banquet);
  if (available === 0) return 'Full';
  if (available <= LOW_SEAT_THRESHOLD) return `Only ${available} ${available === 1 ? 'seat' : 'seats'} left`;
  return 'Seats available';
}

function Chevron() {
  return (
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
  );
}

export default function ChristmasReservationForm({
  banquets: initialBanquets,
  location,
  usingPreviewData,
}: ChristmasReservationFormProps) {
  const [banquets, setBanquets] = useState(initialBanquets);
  const firstAvailable = banquets.find((banquet) => seatsAvailable(banquet) > 0);
  const [selectedBanquetId, setSelectedBanquetId] = useState(
    firstAvailable?.id ?? (banquets.length > 0 ? WAITLIST_CHOICE : '')
  );
  const [formData, setFormData] = useState({
    contactName: '',
    email: '',
    phone: '',
    guestCount: '1',
    attendsChurchRegularly: '',
    churchName: '',
    dietaryNotes: '',
    accessibilityNotes: '',
    comments: '',
    website: '',
  });
  const [step, setStep] = useState<'form' | 'full'>('form');
  const [fullParty, setFullParty] = useState<FullParty | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'success'>('idle');
  const [pendingAction, setPendingAction] = useState<SubmitAction | null>(null);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [previewConfirmation, setPreviewConfirmation] = useState(false);
  // The server found an earlier request with this email and phone and made no new one.
  const [alreadyOnFile, setAlreadyOnFile] = useState(false);
  const fullHeadingRef = useRef<HTMLHeadingElement>(null);
  const partyLegendId = useId();

  const selectedBanquet = banquets.find((banquet) => banquet.id === selectedBanquetId);
  const joiningWaitlist = selectedBanquetId === WAITLIST_CHOICE;
  const anyPartyFull = banquets.some((banquet) => seatsAvailable(banquet) === 0);

  useEffect(() => {
    if (step === 'full') fullHeadingRef.current?.focus();
  }, [step, fullParty]);

  const setField = (name: keyof typeof formData) => (value: string) => {
    setFormData((current) => ({ ...current, [name]: value }));
  };

  const submitReservation = async (
    action: SubmitAction,
    banquetId: string,
    joinWaitlist: boolean
  ) => {
    setStatus('loading');
    setPendingAction(action);
    setError('');

    try {
      const response = await fetch('/api/christmas/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          banquetId,
          contactName: formData.contactName,
          email: formData.email,
          phone: formData.phone,
          guestCount: Number(formData.guestCount),
          attendsChurchRegularly: formData.attendsChurchRegularly === 'yes',
          churchName:
            formData.attendsChurchRegularly === 'yes' ? formData.churchName : '',
          dietaryNotes: formData.dietaryNotes,
          accessibilityNotes: formData.accessibilityNotes,
          comments: formData.comments,
          website: formData.website,
          joinWaitlist,
        }),
      });

      if (!response.ok) {
        const result = await response.clone().json().catch(() => null);
        if (result?.code === 'BANQUET_FULL') {
          if (Array.isArray(result.banquets)) {
            setBanquets((current) =>
              current.map((banquet) => {
                const fresh = result.banquets.find((item: { id: string }) => item.id === banquet.id);
                return fresh ? { ...banquet, ...fresh } : banquet;
              })
            );
          }
          setFullParty({
            fullBanquetId: result.fullBanquetId ?? banquetId,
            alternativeBanquetId: result.alternativeBanquetId ?? null,
          });
          setStep('full');
          setStatus('idle');
          setPendingAction(null);
          return;
        }
        setError(await readError(response, FALLBACK_ERROR));
        setStatus('idle');
        setPendingAction(null);
        return;
      }

      const result = await response.json();
      if (result.reservation) {
        setConfirmation(result.reservation as Confirmation);
        setPreviewConfirmation(result.preview === true);
        setAlreadyOnFile(result.outcome === 'existing');
        setStatus('success');
      } else {
        setError(FALLBACK_ERROR);
        setStatus('idle');
      }
      setPendingAction(null);
    } catch {
      setError(FALLBACK_ERROR);
      setStatus('idle');
      setPendingAction(null);
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!formData.attendsChurchRegularly) {
      setError(ATTENDANCE_ERROR);
      return;
    }
    if (joiningWaitlist) {
      void submitReservation('waitlist', '', true);
      return;
    }
    void submitReservation('form', selectedBanquetId, false);
  };

  const handleRegisterAlternative = () => {
    if (!fullParty?.alternativeBanquetId) return;
    setSelectedBanquetId(fullParty.alternativeBanquetId);
    void submitReservation('alternative', fullParty.alternativeBanquetId, false);
  };

  const handleJoinWaitlist = () => {
    void submitReservation('waitlist', fullParty?.fullBanquetId ?? selectedBanquetId, true);
  };

  const handleGoBack = () => {
    setStep('form');
    setFullParty(null);
    setError('');
  };

  if (status === 'success' && confirmation) {
    const waitlisted = confirmation.status === 'waitlisted';
    const { eventDate, doorsOpen, dinnerAt } = confirmation;
    return (
      <div role="status" style={cardStyle}>
        <p style={eyebrowStyle}>
          {alreadyOnFile
            ? 'Request already on file'
            : waitlisted
              ? 'Waitlist received'
              : 'Reservation received'}
        </p>
        <h2 style={headingStyle}>
          {alreadyOnFile
            ? waitlisted
              ? `You are already on the waitlist, ${confirmation.contactName}.`
              : `You already have a reservation, ${confirmation.contactName}.`
            : waitlisted
              ? `You are on the waitlist, ${confirmation.contactName}.`
              : 'Your reservation is awaiting approval.'}
        </h2>
        <p style={{ color: 'var(--text-secondary)', lineHeight: 1.7, marginBottom: '1.75rem' }}>
          {alreadyOnFile
            ? 'We found a request with this email and phone, so we did not make a new one or send a new email. To make a change, call (806) 371-0089 or email info@citykid.me.'
            : waitlisted
              ? CHRISTMAS_WAITLIST_PROMISE
              : `Your request covers ${confirmation.guestCount} ${confirmation.guestCount === 1 ? 'person' : 'people'} in your household. We will email your family’s ticket after approval.`}
        </p>

        <div
          style={{
            backgroundColor: 'var(--bg-muted)',
            borderRadius: '10px',
            padding: '1.25rem',
            display: 'grid',
            gap: '0.875rem',
          }}
        >
          <div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Confirmation
            </p>
            <p style={{ color: 'var(--text-primary)', fontSize: '1.1rem', fontWeight: 750 }}>
              {confirmation.confirmationCode}
            </p>
          </div>
          {eventDate && (
            <div>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                Party
              </p>
              <p style={{ color: 'var(--text-primary)', fontWeight: 650 }}>
                {formatBanquetDate(eventDate)}
              </p>
            </div>
          )}
          {eventDate && doorsOpen && dinnerAt && (
            <div>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                Schedule
              </p>
              <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                {formatPartySchedule(doorsOpen, dinnerAt)}
              </p>
            </div>
          )}
          <div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Location
            </p>
            <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6 }}>{confirmation.location}</p>
          </div>
        </div>

        {previewConfirmation && (
          <p style={{ marginTop: '1rem', color: 'var(--text-muted)', fontSize: '0.8125rem' }}>
            Local preview: this sample confirmation was not stored or emailed.
          </p>
        )}
      </div>
    );
  }

  if (step === 'full' && fullParty) {
    const fullBanquet = banquets.find((banquet) => banquet.id === fullParty.fullBanquetId);
    const alternativeBanquet = fullParty.alternativeBanquetId
      ? banquets.find((banquet) => banquet.id === fullParty.alternativeBanquetId)
      : undefined;
    const fullDate = fullBanquet ? formatBanquetDate(fullBanquet.event_date, false) : 'selected';
    const alternativeDate = alternativeBanquet
      ? formatBanquetDate(alternativeBanquet.event_date, false)
      : null;
    const loading = status === 'loading';

    return (
      <div className="christmas-full" style={cardStyle} aria-busy={loading}>
        <p style={eyebrowStyle}>Party full</p>
        <h2 ref={fullHeadingRef} tabIndex={-1} style={{ ...headingStyle, outline: 'none' }}>
          The {fullDate} party is full
        </h2>
        <p style={{ color: 'var(--text-secondary)', lineHeight: 1.7, marginBottom: '1.75rem' }}>
          {alternativeDate
            ? `You can register for the ${alternativeDate} party with the same information, or join the one waitlist shared by both parties.`
            : 'The other party cannot seat your family either. You can join the one waitlist shared by both parties with the same information.'}
        </p>

        <p role="alert" className="christmas-form-error">
          {error}
        </p>

        <div className="christmas-form-actions">
          {alternativeDate && (
            <Button
              type="button"
              data-variant="solid"
              onClick={handleRegisterAlternative}
              disabled={loading}
            >
              {loading && pendingAction === 'alternative'
                ? 'Saving your reservation…'
                : `Register for ${alternativeDate}`}
            </Button>
          )}
          <Button
            type="button"
            data-variant={alternativeDate ? undefined : 'solid'}
            onClick={handleJoinWaitlist}
            disabled={loading}
          >
            {loading && pendingAction === 'waitlist'
              ? 'Adding you to the waitlist…'
              : 'Add me to the waitlist'}
          </Button>
        </div>

        <p className="christmas-form-back">
          <Button type="button" onClick={handleGoBack} disabled={loading}>
            Go back
          </Button>
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="christmas-form">
      {usingPreviewData && process.env.NODE_ENV === 'development' && (
        <div
          style={{
            padding: '0.875rem 1rem',
            borderRadius: '8px',
            backgroundColor: 'rgba(234, 179, 8, 0.12)',
            border: '1px solid rgba(202, 138, 4, 0.35)',
            color: 'var(--text-secondary)',
            fontSize: '0.875rem',
          }}
        >
          Local preview mode is using the configured party dates and sample availability.
        </div>
      )}

      <FieldSet className="christmas-party-set">
        <FieldLegend id={partyLegendId}>Choose your party</FieldLegend>
        <RadioGroup
          className="christmas-banquet-grid"
          aria-labelledby={partyLegendId}
          value={selectedBanquetId || null}
          onValueChange={(value) => setSelectedBanquetId(value ?? '')}
        >
          {banquets.map((banquet) => {
            const available = seatsAvailable(banquet);
            const isFull = available === 0;

            return (
              <label key={banquet.id} className="christmas-party-card">
                <span className="christmas-party-card-top">
                  <Radio value={banquet.id} disabled={isFull}>
                    <RadioIndicator />
                  </Radio>
                  <span className="christmas-party-card-order">Party {banquet.display_order}</span>
                </span>
                <span className="christmas-party-card-date">
                  {formatBanquetDate(banquet.event_date, false)}
                </span>
                <span className="christmas-party-card-schedule">
                  {formatPartySchedule(banquet.doors_open, banquet.dinner_at)}
                </span>
                <span
                  className="christmas-party-card-seats"
                  data-seats={isFull ? 'full' : available <= LOW_SEAT_THRESHOLD ? 'low' : 'open'}
                >
                  {availabilityLabel(banquet)}
                </span>
              </label>
            );
          })}
          {anyPartyFull && (
            <label className="christmas-party-card christmas-waitlist-card">
              <span className="christmas-party-card-top">
                <Radio value={WAITLIST_CHOICE}>
                  <RadioIndicator />
                </Radio>
                <span className="christmas-party-card-order">Waitlist</span>
              </span>
              <span className="christmas-party-card-date">Join the waitlist</span>
              <span className="christmas-party-card-schedule">
                We will add your family to the waitlist. {CHRISTMAS_WAITLIST_PROMISE}
              </span>
            </label>
          )}
        </RadioGroup>
      </FieldSet>

      <div className="christmas-form-grid">
        <Field name="contactName">
          <FieldLabel>Parent or guardian name</FieldLabel>
          <Input
            required
            autoComplete="name"
            value={formData.contactName}
            onValueChange={setField('contactName')}
          />
          <FieldError match="valueMissing">Enter your name.</FieldError>
        </Field>
        <Field name="guestCount">
          <FieldLabel>Number of guests</FieldLabel>
          <Select
            items={guestOptions}
            required
            value={formData.guestCount}
            onValueChange={(value) => setField('guestCount')(String(value ?? '1'))}
          >
            <SelectTrigger>
              <SelectValue />
              <Chevron />
            </SelectTrigger>
            <SelectContent>
              {guestOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                  <SelectItemIndicator>&#10003;</SelectItemIndicator>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field name="email">
          <FieldLabel>Email</FieldLabel>
          <Input
            type="email"
            required
            autoComplete="email"
            value={formData.email}
            onValueChange={setField('email')}
          />
          <FieldError match="valueMissing">Enter your email address.</FieldError>
          <FieldError match="typeMismatch">
            Enter an email address like name@example.com.
          </FieldError>
        </Field>
        <Field name="phone">
          <FieldLabel>Mobile phone</FieldLabel>
          <Input
            type="tel"
            required
            autoComplete="tel"
            placeholder="(806) 555-0123"
            value={formData.phone}
            onValueChange={setField('phone')}
          />
          <FieldError match="valueMissing">Enter your mobile phone number.</FieldError>
        </Field>
      </div>

      <div className="christmas-form-grid">
        <Field name="attendsChurchRegularly">
          <FieldLabel>Do you regularly attend a church?</FieldLabel>
          <Select
            items={attendanceOptions}
            required
            placeholder="Select yes or no"
            value={formData.attendsChurchRegularly || null}
            onValueChange={(value) => {
              const next = value ? String(value) : '';
              setFormData((current) => ({
                ...current,
                attendsChurchRegularly: next,
                churchName: next === 'yes' ? current.churchName : '',
              }));
            }}
          >
            <SelectTrigger>
              <SelectValue />
              <Chevron />
            </SelectTrigger>
            <SelectContent>
              {attendanceOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                  <SelectItemIndicator>&#10003;</SelectItemIndicator>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError match="valueMissing">Choose yes or no.</FieldError>
        </Field>

        {formData.attendsChurchRegularly === 'yes' && (
          <Field name="churchName">
            <FieldLabel>
              Church name <span className="christmas-form-optional">(optional)</span>
            </FieldLabel>
            <Input
              autoComplete="organization"
              maxLength={160}
              placeholder="Name of the church you attend"
              value={formData.churchName}
              onValueChange={setField('churchName')}
            />
          </Field>
        )}
      </div>

      <Field name="dietaryNotes">
        <FieldLabel>
          Dietary needs <span className="christmas-form-optional">(optional)</span>
        </FieldLabel>
        <Input
          placeholder="Food allergies or dietary needs"
          value={formData.dietaryNotes}
          onValueChange={setField('dietaryNotes')}
        />
      </Field>

      <Field name="accessibilityNotes">
        <FieldLabel>
          Accessibility needs <span className="christmas-form-optional">(optional)</span>
        </FieldLabel>
        <Input
          placeholder="Wheelchair access, seating assistance, or other needs"
          value={formData.accessibilityNotes}
          onValueChange={setField('accessibilityNotes')}
        />
      </Field>

      <Field name="comments">
        <FieldLabel>
          Anything else we should know? <span className="christmas-form-optional">(optional)</span>
        </FieldLabel>
        <Textarea
          rows={3}
          value={formData.comments}
          onValueChange={setField('comments')}
        />
      </Field>

      {/* Honeypot: people do not see this input. Bots often fill it. */}
      <div aria-hidden="true" className="christmas-form-trap">
        <input
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={formData.website}
          onChange={(event) => setField('website')(event.target.value)}
        />
      </div>

      <p role="alert" className="christmas-form-error">
        {error}
      </p>

      <div className="christmas-form-submit">
        <Button
          type="submit"
          data-variant="solid"
          disabled={status === 'loading' || (!selectedBanquet && !joiningWaitlist)}
        >
          {status === 'loading'
            ? joiningWaitlist
              ? 'Adding you to the waitlist…'
              : 'Saving your reservation…'
            : joiningWaitlist
              ? 'Join the waitlist.'
              : 'Reserve your place.'}
        </Button>
        <p className="christmas-form-location">{location}</p>
      </div>
    </form>
  );
}
