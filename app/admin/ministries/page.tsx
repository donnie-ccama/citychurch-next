'use client';

import { useEffect, useId, useRef, useState } from 'react';
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@ui-sdk/react/alert-dialog';
import { Button } from '@ui-sdk/react/button';
import { Checkbox, CheckboxIndicator } from '@ui-sdk/react/checkbox';
import { DateInput } from '@ui-sdk/react/date-input';
import { Field, FieldLabel } from '@ui-sdk/react/field';
import { Input } from '@ui-sdk/react/input';
import { Textarea } from '@ui-sdk/react/textarea';
import { TimeInput } from '@ui-sdk/react/time-input';
import {
  Toast,
  ToastDescription,
  ToastRegion,
  ToastTitle,
  createToaster,
} from '@ui-sdk/react/toast';
import { Event } from '@/lib/types';
import '../admin-crud.css';

const NEW_BUTTON = 'new';

const blankForm = {
  title: '',
  event_date: '',
  event_time: '',
  description: '',
  location: '',
  registration_url: '',
  featured: false,
  active: true,
};

const demoMinistries: Event[] = [
  {
    id: '1',
    title: 'Sunday Service',
    event_date: '2024-03-10',
    event_time: '10:00 AM',
    description: 'Join us for our weekly Sunday worship service.',
    location: 'Main Sanctuary',
    registration_url: 'https://forms.google.com/example1',
    image_url: null,
    featured: true,
    active: true,
    created_at: '2024-03-01',
  },
  {
    id: '2',
    title: 'Youth Group Meeting',
    event_date: '2024-03-12',
    event_time: '6:00 PM',
    description: 'Weekly youth group gathering for students in grades 6-12.',
    location: 'Youth Center',
    registration_url: 'https://forms.google.com/example2',
    image_url: null,
    featured: false,
    active: true,
    created_at: '2024-02-28',
  },
  {
    id: '3',
    title: 'Community Outreach',
    event_date: '2024-03-15',
    event_time: '2:00 PM',
    description: 'Serve our local community through various outreach programs.',
    location: 'Downtown Food Bank',
    registration_url: 'https://forms.google.com/example3',
    image_url: null,
    featured: true,
    active: true,
    created_at: '2024-02-25',
  },
];

export default function MinistriesAdminPage() {
  const headingId = useId();
  const [toaster] = useState(() => createToaster());
  const [ministries, setMinistries] = useState<Event[]>(demoMinistries);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState(blankForm);
  const newButton = useRef<HTMLButtonElement>(null);
  const deleteButtons = useRef(new Map<string, HTMLButtonElement>());
  const focusAfterDelete = useRef<string | null>(null);

  useEffect(() => () => void toaster.dismiss(), [toaster]);

  useEffect(() => {
    const target = focusAfterDelete.current;
    if (target === null) return;
    focusAfterDelete.current = null;
    const element =
      target === NEW_BUTTON ? newButton.current : deleteButtons.current.get(target);
    element?.focus();
  }, [ministries]);

  const updateField = <K extends keyof typeof blankForm>(key: K, value: (typeof blankForm)[K]) =>
    setFormData((f) => ({ ...f, [key]: value }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newMinistry: Event = {
      id: String(ministries.length + 1),
      title: formData.title,
      event_date: formData.event_date,
      event_time: formData.event_time,
      description: formData.description,
      location: formData.location,
      registration_url: formData.registration_url,
      image_url: null,
      featured: formData.featured,
      active: formData.active,
      created_at: new Date().toISOString().split('T')[0],
    };
    setMinistries([newMinistry, ...ministries]);
    setFormData(blankForm);
    setShowForm(false);
    toaster.success('Ministry saved.');
    console.log('Ministry created:', newMinistry);
  };

  const handleDelete = (id: string) => {
    const index = ministries.findIndex((m) => m.id === id);
    const next = ministries[index + 1] ?? ministries[index - 1];
    focusAfterDelete.current = next ? next.id : NEW_BUTTON;
    setMinistries((list) => list.filter((m) => m.id !== id));
    toaster.success('Ministry deleted.');
    console.log('Ministry deleted:', id);
  };

  return (
    <div className="admin-crud">
      <div className="admin-crud-header">
        <h1>Ministries</h1>
        <Button ref={newButton} data-variant="solid" onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Close form' : '+ New Ministry'}
        </Button>
      </div>

      {showForm && (
        <div className="admin-crud-card admin-crud-editor">
          <h2 id={headingId}>Create New Ministry</h2>
          <form aria-labelledby={headingId} onSubmit={handleSubmit} className="admin-crud-form">
            <Field>
              <FieldLabel>Title</FieldLabel>
              <Input
                required
                value={formData.title}
                onValueChange={(value) => updateField('title', value)}
              />
            </Field>

            <div className="admin-crud-row">
              <Field>
                <FieldLabel>Date</FieldLabel>
                <DateInput
                  required
                  value={formData.event_date || null}
                  onValueChange={(value) => updateField('event_date', value ?? '')}
                />
              </Field>
              <Field>
                <FieldLabel>Time</FieldLabel>
                <TimeInput
                  required
                  value={formData.event_time || null}
                  onValueChange={(value) => updateField('event_time', value ?? '')}
                />
              </Field>
            </div>

            <Field>
              <FieldLabel>Location</FieldLabel>
              <Input
                required
                value={formData.location}
                onValueChange={(value) => updateField('location', value)}
              />
            </Field>

            <Field>
              <FieldLabel>Description</FieldLabel>
              <Textarea
                className="admin-crud-textarea"
                value={formData.description}
                onValueChange={(value) => updateField('description', value)}
              />
            </Field>

            <Field>
              <FieldLabel>Registration URL (Google Form)</FieldLabel>
              <Input
                type="url"
                placeholder="https://forms.google.com/..."
                value={formData.registration_url}
                onValueChange={(value) => updateField('registration_url', value)}
              />
            </Field>

            <div className="admin-crud-checks">
              <label className="admin-crud-check">
                <Checkbox
                  checked={formData.featured}
                  onCheckedChange={(checked) => updateField('featured', checked === true)}
                >
                  <CheckboxIndicator aria-hidden="true">&#10003;</CheckboxIndicator>
                </Checkbox>
                Featured ministry
              </label>
              <label className="admin-crud-check">
                <Checkbox
                  checked={formData.active}
                  onCheckedChange={(checked) => updateField('active', checked === true)}
                >
                  <CheckboxIndicator aria-hidden="true">&#10003;</CheckboxIndicator>
                </Checkbox>
                Active ministry
              </label>
            </div>

            <div className="admin-crud-actions">
              <Button type="submit" data-variant="solid">
                Save Ministry
              </Button>
              <Button onClick={() => setShowForm(false)}>Cancel</Button>
            </div>
          </form>
        </div>
      )}

      <div className="admin-crud-card admin-crud-table-wrap">
        <table className="admin-crud-table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Date</th>
              <th>Time</th>
              <th>Location</th>
              <th>Active</th>
              <th data-align="center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {ministries.map((ministry) => (
              <tr key={ministry.id}>
                <td className="admin-crud-title">{ministry.title}</td>
                <td className="admin-crud-muted">{ministry.event_date}</td>
                <td className="admin-crud-muted">{ministry.event_time}</td>
                <td className="admin-crud-muted">{ministry.location}</td>
                <td>
                  <span className="admin-crud-badge" data-on={ministry.active || undefined}>
                    {ministry.active ? 'Yes' : 'No'}
                  </span>
                </td>
                <td data-align="center">
                  <div className="admin-crud-row-actions">
                    <Button
                      aria-label={`Edit ${ministry.title}`}
                      onClick={() => console.log('Edit:', ministry.id)}
                    >
                      Edit
                    </Button>
                    <DeleteMinistryButton
                      ministry={ministry}
                      onDelete={handleDelete}
                      triggerRef={(el) => {
                        if (el) deleteButtons.current.set(ministry.id, el);
                        else deleteButtons.current.delete(ministry.id);
                      }}
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {ministries.length === 0 && (
        <p className="admin-crud-empty">No ministries yet. Create your first one!</p>
      )}

      <ToastRegion toaster={toaster}>
        {() => (
          <Toast>
            <div data-slot="stack">
              <ToastTitle />
              <ToastDescription />
            </div>
          </Toast>
        )}
      </ToastRegion>
    </div>
  );
}

function DeleteMinistryButton({
  ministry,
  onDelete,
  triggerRef,
}: {
  ministry: Event;
  onDelete: (id: string) => void;
  triggerRef: (el: HTMLButtonElement | null) => void;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger
        ref={triggerRef}
        data-variant="destructive"
        aria-label={`Delete ${ministry.title}`}
      >
        Delete
      </AlertDialogTrigger>
      <AlertDialogBackdrop />
      <AlertDialogContent className="admin-crud-dialog">
        <div data-slot="stack">
          <AlertDialogTitle>Delete “{ministry.title}”?</AlertDialogTitle>
          <AlertDialogDescription>
            This removes the ministry from the list. You cannot undo this.
          </AlertDialogDescription>
        </div>
        <div data-slot="row">
          <AlertDialogClose>Keep ministry</AlertDialogClose>
          <AlertDialogClose
            data-variant="destructive"
            value="confirm"
            data-agent-confirm={`Deletes the ministry “${ministry.title}”`}
            action={() => onDelete(ministry.id)}
          >
            Delete forever
          </AlertDialogClose>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
