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
import { Field, FieldLabel } from '@ui-sdk/react/field';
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
import {
  Toast,
  ToastDescription,
  ToastRegion,
  ToastTitle,
  createToaster,
} from '@ui-sdk/react/toast';
import { MediaItem } from '@/lib/types';
import '../admin-crud.css';

type MediaType = MediaItem['media_type'];

const NEW_BUTTON = 'new';

const MEDIA_TYPES: { value: MediaType; label: string }[] = [
  { value: 'photo', label: 'Photo' },
  { value: 'training_video', label: 'Training Video' },
  { value: 'podcast', label: 'Podcast' },
];

const blankForm = {
  title: '',
  media_type: 'photo' as MediaType,
  url: '',
  thumbnail_url: '',
  description: '',
};

const demoMediaItems: MediaItem[] = [
  {
    id: '1',
    title: 'Sunday Service - March 3',
    media_type: 'photo',
    url: 'https://images.unsplash.com/photo-1511632765486-a01980e01a18?w=800',
    thumbnail_url: 'https://images.unsplash.com/photo-1511632765486-a01980e01a18?w=200',
    description: 'Photos from our Sunday service.',
    created_at: '2024-03-03',
  },
  {
    id: '2',
    title: 'Prayer Guide Video',
    media_type: 'training_video',
    url: 'https://youtube.com/watch?v=example1',
    thumbnail_url: null,
    description: 'A short guide on how to develop a prayer habit.',
    created_at: '2024-03-01',
  },
  {
    id: '3',
    title: 'Spiritual Growth Podcast',
    media_type: 'podcast',
    url: 'https://podcast.example.com/episode1',
    thumbnail_url: null,
    description: 'Weekly podcast about spiritual growth and community.',
    created_at: '2024-02-28',
  },
];

function getMediaTypeLabel(type: string) {
  switch (type) {
    case 'training_video':
      return 'Training Video';
    case 'podcast':
      return 'Podcast';
    default:
      return 'Photo';
  }
}

export default function MediaAdminPage() {
  const headingId = useId();
  const [toaster] = useState(() => createToaster());
  const [mediaItems, setMediaItems] = useState<MediaItem[]>(demoMediaItems);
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
  }, [mediaItems]);

  const updateField = <K extends keyof typeof blankForm>(key: K, value: (typeof blankForm)[K]) =>
    setFormData((f) => ({ ...f, [key]: value }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newItem: MediaItem = {
      id: String(mediaItems.length + 1),
      title: formData.title,
      media_type: formData.media_type,
      url: formData.url,
      thumbnail_url: formData.thumbnail_url || null,
      description: formData.description,
      created_at: new Date().toISOString().split('T')[0],
    };
    setMediaItems([newItem, ...mediaItems]);
    setFormData(blankForm);
    setShowForm(false);
    toaster.success('Media item saved.');
    console.log('Media item created:', newItem);
  };

  const handleDelete = (id: string) => {
    const index = mediaItems.findIndex((item) => item.id === id);
    const next = mediaItems[index + 1] ?? mediaItems[index - 1];
    focusAfterDelete.current = next ? next.id : NEW_BUTTON;
    setMediaItems((items) => items.filter((item) => item.id !== id));
    toaster.success('Media item deleted.');
    console.log('Media item deleted:', id);
  };

  return (
    <div className="admin-crud">
      <div className="admin-crud-header">
        <h1>Media</h1>
        <Button ref={newButton} data-variant="solid" onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Close form' : '+ New Media'}
        </Button>
      </div>

      {showForm && (
        <div className="admin-crud-card admin-crud-editor">
          <h2 id={headingId}>Create New Media</h2>
          <form aria-labelledby={headingId} onSubmit={handleSubmit} className="admin-crud-form">
            <Field>
              <FieldLabel>Title</FieldLabel>
              <Input
                required
                value={formData.title}
                onValueChange={(value) => updateField('title', value)}
              />
            </Field>

            <Field>
              <FieldLabel>Type</FieldLabel>
              <Select
                required
                items={MEDIA_TYPES}
                value={formData.media_type}
                onValueChange={(value) => updateField('media_type', value as MediaType)}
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
                  {MEDIA_TYPES.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                      <SelectItemIndicator>&#10003;</SelectItemIndicator>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <Field>
              <FieldLabel>URL</FieldLabel>
              <Input
                type="url"
                required
                placeholder="https://..."
                value={formData.url}
                onValueChange={(value) => updateField('url', value)}
              />
            </Field>

            <Field>
              <FieldLabel>Thumbnail URL</FieldLabel>
              <Input
                type="url"
                placeholder="https://..."
                value={formData.thumbnail_url}
                onValueChange={(value) => updateField('thumbnail_url', value)}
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

            <div className="admin-crud-actions">
              <Button type="submit" data-variant="solid">
                Save Media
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
              <th>Type</th>
              <th>URL</th>
              <th>Description</th>
              <th data-align="center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {mediaItems.map((item) => (
              <tr key={item.id}>
                <td className="admin-crud-title">{item.title}</td>
                <td className="admin-crud-muted">{getMediaTypeLabel(item.media_type)}</td>
                <td>
                  <a
                    className="admin-crud-link"
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    View
                  </a>
                </td>
                <td className="admin-crud-muted">
                  {item.description.substring(0, 50)}
                  {item.description.length > 50 ? '...' : ''}
                </td>
                <td data-align="center">
                  <div className="admin-crud-row-actions">
                    <Button
                      aria-label={`Edit ${item.title}`}
                      onClick={() => console.log('Edit:', item.id)}
                    >
                      Edit
                    </Button>
                    <DeleteMediaButton
                      item={item}
                      onDelete={handleDelete}
                      triggerRef={(el) => {
                        if (el) deleteButtons.current.set(item.id, el);
                        else deleteButtons.current.delete(item.id);
                      }}
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {mediaItems.length === 0 && (
        <p className="admin-crud-empty">No media items yet. Upload your first one!</p>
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

function DeleteMediaButton({
  item,
  onDelete,
  triggerRef,
}: {
  item: MediaItem;
  onDelete: (id: string) => void;
  triggerRef: (el: HTMLButtonElement | null) => void;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger
        ref={triggerRef}
        data-variant="destructive"
        aria-label={`Delete ${item.title}`}
      >
        Delete
      </AlertDialogTrigger>
      <AlertDialogBackdrop />
      <AlertDialogContent className="admin-crud-dialog">
        <div data-slot="stack">
          <AlertDialogTitle>Delete “{item.title}”?</AlertDialogTitle>
          <AlertDialogDescription>
            This removes the item from the media list. You cannot undo this.
          </AlertDialogDescription>
        </div>
        <div data-slot="row">
          <AlertDialogClose>Keep item</AlertDialogClose>
          <AlertDialogClose
            data-variant="destructive"
            value="confirm"
            data-agent-confirm={`Deletes the media item “${item.title}”`}
            action={() => onDelete(item.id)}
          >
            Delete forever
          </AlertDialogClose>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
