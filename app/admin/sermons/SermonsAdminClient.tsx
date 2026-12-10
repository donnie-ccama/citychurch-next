'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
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
import {
  Toast,
  ToastDescription,
  ToastRegion,
  ToastTitle,
  createToaster,
} from '@ui-sdk/react/toast';
import {
  saveSermon,
  deleteSermon,
  previewVimeo,
  type SaveSermonInput,
  type VimeoPreview,
} from './actions';
import { Sermon } from '@/lib/types';
import { SessionEndedNotice } from '../session-ended-notice';
import '../admin-crud.css';

interface Props {
  sermons: Sermon[];
}

type FormState = SaveSermonInput;

const NEW_BUTTON = 'new';

const blankForm: FormState = {
  title: '',
  speaker: '',
  series: '',
  sermon_date: '',
  video_url: '',
  description: '',
  scripture_reference: '',
  transcript_markdown: '',
  featured: false,
  published: true,
};

function fromSermon(s: Sermon): FormState {
  return {
    id: s.id,
    title: s.title,
    speaker: s.speaker,
    series: s.series ?? '',
    sermon_date: s.sermon_date,
    video_url: s.video_url ?? '',
    description: s.description ?? '',
    scripture_reference: s.scripture_reference ?? '',
    transcript_markdown: s.transcript_markdown ?? '',
    featured: s.featured,
    published: s.published,
  };
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}m ${s}s`;
}

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

export default function SermonsAdminClient({ sermons }: Props) {
  const router = useRouter();
  const headingId = useId();
  const [toaster] = useState(() => createToaster());
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<FormState>(blankForm);
  const [vimeoPreview, setVimeoPreview] = useState<VimeoPreview | null>(null);
  const [vimeoError, setVimeoError] = useState<string | null>(null);
  const [vimeoLoading, setVimeoLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sessionEnded, setSessionEnded] = useState(false);
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const newButton = useRef<HTMLButtonElement>(null);
  const formHeading = useRef<HTMLHeadingElement>(null);
  const deleteButtons = useRef(new Map<string, HTMLButtonElement>());
  const focusAfterDelete = useRef<string | null>(null);

  const visible = sermons.filter((s) => !deletedIds.includes(s.id));
  const isEdit = Boolean(form.id);

  useEffect(() => () => void toaster.dismiss(), [toaster]);

  useEffect(() => {
    const target = focusAfterDelete.current;
    if (target === null) return;
    focusAfterDelete.current = null;
    const element =
      target === NEW_BUTTON
        ? (newButton.current ?? formHeading.current)
        : deleteButtons.current.get(target);
    element?.focus();
  }, [deletedIds]);

  const openCreate = () => {
    setForm(blankForm);
    setVimeoPreview(null);
    setVimeoError(null);
    setShowForm(true);
  };

  const openEdit = (s: Sermon) => {
    setForm(fromSermon(s));
    setVimeoPreview(
      s.vimeo_id && s.thumbnail_url
        ? {
            vimeo_id: s.vimeo_id,
            title: s.title,
            duration: s.duration_seconds ?? 0,
            thumbnail_url: s.thumbnail_url,
            author_name: s.speaker,
          }
        : null
    );
    setVimeoError(null);
    setShowForm(true);
  };

  const close = () => {
    setShowForm(false);
    setForm(blankForm);
    setVimeoPreview(null);
    setVimeoError(null);
  };

  const updateField = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const handleVimeoBlur = async () => {
    if (!form.video_url.trim()) {
      setVimeoPreview(null);
      setVimeoError(null);
      return;
    }
    setVimeoLoading(true);
    setVimeoError(null);
    try {
      const result = await previewVimeo(form.video_url);
      if (result.ok) {
        setVimeoPreview(result.preview);
      } else if ('reason' in result) {
        setVimeoPreview(null);
        setSessionEnded(true);
      } else {
        setVimeoPreview(null);
        setVimeoError(result.error);
      }
    } catch (e) {
      setVimeoPreview(null);
      setVimeoError(errorText(e));
    } finally {
      setVimeoLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const result = await saveSermon(form);
      if (!result.ok) {
        setSessionEnded(true);
        return;
      }
      setSessionEnded(false);
      toaster.success('Sermon saved.');
      close();
      router.refresh();
    } catch (e) {
      toaster.error(errorText(e));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (sermon: Sermon) => {
    try {
      const result = await deleteSermon(sermon.id);
      if (!result.ok) {
        setSessionEnded(true);
        return;
      }
    } catch (e) {
      toaster.error(errorText(e));
      return;
    }
    const index = visible.findIndex((s) => s.id === sermon.id);
    const next = visible[index + 1] ?? visible[index - 1];
    focusAfterDelete.current = next ? next.id : NEW_BUTTON;
    setSessionEnded(false);
    setDeletedIds((ids) => [...ids, sermon.id]);
    toaster.success('Sermon deleted.');
    router.refresh();
  };

  return (
    <div className="admin-crud">
      {sessionEnded && <SessionEndedNotice path="/admin/sermons" />}
      <div className="admin-crud-header">
        <h1>Sermons</h1>
        {!showForm && (
          <Button ref={newButton} data-variant="solid" onClick={openCreate}>
            + New Sermon
          </Button>
        )}
      </div>

      {showForm && (
        <div className="admin-crud-card admin-crud-editor">
          <h2 id={headingId} ref={formHeading} tabIndex={-1}>{isEdit ? 'Edit sermon' : 'New sermon'}</h2>
          <form aria-labelledby={headingId} onSubmit={handleSubmit} className="admin-crud-form">
            <Field>
              <FieldLabel>Title</FieldLabel>
              <Input
                required
                value={form.title}
                onValueChange={(value) => updateField('title', value)}
              />
            </Field>

            <div className="admin-crud-row">
              <Field>
                <FieldLabel>Speaker</FieldLabel>
                <Input
                  required
                  value={form.speaker}
                  onValueChange={(value) => updateField('speaker', value)}
                />
              </Field>
              <Field>
                <FieldLabel>Series</FieldLabel>
                <Input
                  value={form.series}
                  onValueChange={(value) => updateField('series', value)}
                />
              </Field>
            </div>

            <div className="admin-crud-row">
              <Field>
                <FieldLabel>Sermon date</FieldLabel>
                <DateInput
                  required
                  value={form.sermon_date || null}
                  onValueChange={(value) => updateField('sermon_date', value ?? '')}
                />
              </Field>
              <Field>
                <FieldLabel>Scripture reference</FieldLabel>
                <Input
                  placeholder="e.g. Ephesians 5:21–33"
                  value={form.scripture_reference}
                  onValueChange={(value) => updateField('scripture_reference', value)}
                />
              </Field>
            </div>

            <Field>
              <FieldLabel>Vimeo URL</FieldLabel>
              <Input
                type="url"
                placeholder="https://vimeo.com/1172206088 or https://player.vimeo.com/video/…"
                value={form.video_url}
                onValueChange={(value) => updateField('video_url', value)}
                onBlur={handleVimeoBlur}
              />
              {vimeoLoading && <p className="admin-crud-note">Looking up Vimeo metadata…</p>}
              {vimeoError && !vimeoLoading && (
                <p className="admin-crud-note" data-error>
                  {vimeoError}
                </p>
              )}
              {vimeoPreview && !vimeoLoading && (
                <div className="admin-crud-preview">
                  {/* eslint-disable-next-line @next/next/no-img-element -- Vimeo thumbnail URL. next/image needs remote-domain config. */}
                  <img src={vimeoPreview.thumbnail_url} alt={vimeoPreview.title} />
                  <div>
                    <p>{vimeoPreview.title}</p>
                    <p className="admin-crud-muted">
                      {vimeoPreview.author_name} · {formatDuration(vimeoPreview.duration)} · ID{' '}
                      {vimeoPreview.vimeo_id}
                    </p>
                  </div>
                </div>
              )}
            </Field>

            <Field>
              <FieldLabel>Description</FieldLabel>
              <Textarea
                className="admin-crud-textarea"
                value={form.description}
                onValueChange={(value) => updateField('description', value)}
              />
            </Field>

            <Field>
              <FieldLabel>Transcript (markdown)</FieldLabel>
              <Textarea
                className="admin-crud-mono"
                placeholder="Use # for headings, > for quotes, **bold**, *italic*, - for lists."
                value={form.transcript_markdown}
                onValueChange={(value) => updateField('transcript_markdown', value)}
              />
            </Field>

            <div className="admin-crud-checks">
              <label className="admin-crud-check">
                <Checkbox
                  checked={form.featured}
                  onCheckedChange={(checked) => updateField('featured', checked === true)}
                >
                  <CheckboxIndicator aria-hidden="true">&#10003;</CheckboxIndicator>
                </Checkbox>
                Featured
              </label>
              <label className="admin-crud-check">
                <Checkbox
                  checked={form.published}
                  onCheckedChange={(checked) => updateField('published', checked === true)}
                >
                  <CheckboxIndicator aria-hidden="true">&#10003;</CheckboxIndicator>
                </Checkbox>
                Published
              </label>
            </div>

            <div className="admin-crud-actions">
              <Button
                type="submit"
                data-variant="solid"
                disabled={saving}
                focusableWhenDisabled
                aria-busy={saving || undefined}
              >
                {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create sermon'}
              </Button>
              <Button onClick={close} disabled={saving}>
                Cancel
              </Button>
            </div>
          </form>
        </div>
      )}

      <div className="admin-crud-card admin-crud-table-wrap">
        <table className="admin-crud-table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Speaker</th>
              <th>Series</th>
              <th>Date</th>
              <th>Status</th>
              <th data-align="end">Actions</th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td colSpan={6} className="admin-crud-empty">
                  No sermons yet — click &ldquo;+ New Sermon&rdquo; to add one.
                </td>
              </tr>
            ) : (
              visible.map((s) => (
                <tr key={s.id}>
                  <td className="admin-crud-title">
                    {s.title}
                    {!s.vimeo_id && s.video_url && (
                      <span className="admin-crud-muted"> (non-Vimeo URL)</span>
                    )}
                  </td>
                  <td className="admin-crud-muted">{s.speaker}</td>
                  <td className="admin-crud-muted">{s.series || '—'}</td>
                  <td className="admin-crud-muted">{s.sermon_date}</td>
                  <td>
                    <span className="admin-crud-badge" data-on={s.published || undefined}>
                      {s.published ? 'Published' : 'Draft'}
                    </span>
                    {s.featured && (
                      <span className="admin-crud-badge" data-on>
                        Featured
                      </span>
                    )}
                  </td>
                  <td data-align="end">
                    <div className="admin-crud-row-actions">
                      <Button
                        aria-label={`Edit ${s.title}`}
                        disabled={saving}
                        onClick={() => openEdit(s)}
                      >
                        Edit
                      </Button>
                      <DeleteSermonButton
                        sermon={s}
                        onDelete={handleDelete}
                        triggerRef={(el) => {
                          if (el) deleteButtons.current.set(s.id, el);
                          else deleteButtons.current.delete(s.id);
                        }}
                      />
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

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

function DeleteSermonButton({
  sermon,
  onDelete,
  triggerRef,
}: {
  sermon: Sermon;
  onDelete: (sermon: Sermon) => Promise<void>;
  triggerRef: (el: HTMLButtonElement | null) => void;
}) {
  return (
    <AlertDialog pendingAnnouncement="Deleting sermon">
      <AlertDialogTrigger
        ref={triggerRef}
        data-variant="destructive"
        aria-label={`Delete ${sermon.title}`}
      >
        Delete
      </AlertDialogTrigger>
      <AlertDialogBackdrop />
      <AlertDialogContent className="admin-crud-dialog">
        <div data-slot="stack">
          <AlertDialogTitle>Delete “{sermon.title}”?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently removes it from the site. You cannot undo this.
          </AlertDialogDescription>
        </div>
        <div data-slot="row">
          <AlertDialogClose>Keep sermon</AlertDialogClose>
          <AlertDialogClose
            data-variant="destructive"
            value="confirm"
            data-agent-confirm={`Deletes the sermon “${sermon.title}”`}
            action={() => onDelete(sermon)}
          >
            Delete forever
          </AlertDialogClose>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
