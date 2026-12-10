'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { Button } from '@ui-sdk/react/button';
import { Field, FieldLabel } from '@ui-sdk/react/field';
import {
  FileInput,
  FileInputDropzone,
  FileInputItem,
  FileInputItemRemove,
  FileInputList,
  FileInputTrigger,
  type FileRejection,
} from '@ui-sdk/react/file-input';
import { Textarea } from '@ui-sdk/react/textarea';
import { readError } from '@/lib/form-error';

const FALLBACK_ERROR =
  'We could not send your photo. Call (806) 371-0089 or email info@citykid.me.';
const TYPE_ERROR = 'Choose a JPG, PNG, WebP, GIF or HEIC photo.';
const SIZE_ERROR = 'This photo is too large. The limit is 20 MB.';
const MAX_SIZE = 20 * 1024 * 1024;
const MAX_CHARS = 300;
const EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'heic'];
const MIME_BY_EXTENSION: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  heic: 'image/heic',
};
const ACCEPT = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  ...EXTENSIONS.map((ext) => `.${ext}`),
];

function Preview({ file }: { file: File }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const next = URL.createObjectURL(file);
    // An object URL needs create and revoke in the same effect (ui-sdk file-input docs).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt="" data-slot="preview" /> : null;
}

export default function ProofOfLifeSubmitForm() {
  const [files, setFiles] = useState<File[]>([]);
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const file = files[0] ?? null;

  const handleReject = (rejected: FileRejection[]) => {
    const tooBig = rejected.some((r) => r.reasons.includes('file-too-large'));
    setError(tooBig ? SIZE_ERROR : TYPE_ERROR);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!file) return;

    setLoading(true);
    setError('');
    setSuccess(false);

    try {
      // Step 1: Upload the photo straight to Supabase Storage.
      // This skips the Vercel 4.5 MB body limit.
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

      if (!supabaseUrl || !supabaseKey) {
        setError(FALLBACK_ERROR);
        return;
      }

      const supabase = createClient(supabaseUrl, supabaseKey);

      const rawExt = (file.name.split('.').pop() || '').toLowerCase();
      const ext = EXTENSIONS.includes(rawExt) ? rawExt : 'jpg';
      const filename = `${crypto.randomUUID()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('proof-of-life-photos')
        .upload(filename, file, {
          contentType: file.type || MIME_BY_EXTENSION[ext],
          cacheControl: '3600',
        });

      if (uploadError) {
        setError(FALLBACK_ERROR);
        return;
      }

      const { data: urlData } = supabase.storage
        .from('proof-of-life-photos')
        .getPublicUrl(filename);

      // Step 2: Send the URL and description to the API route.
      const res = await fetch('/api/proof-of-life', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          photo_url: urlData.publicUrl,
          description: description.trim() || null,
        }),
      });

      if (res.ok) {
        setSuccess(true);
        setFiles([]);
        setDescription('');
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
    <form onSubmit={handleSubmit} className="pol-form">
      <FileInput
        accept={ACCEPT}
        maxSize={MAX_SIZE}
        value={files}
        onValueChange={(value) => {
          setFiles(value);
          if (value.length) {
            setError('');
            setSuccess(false);
          }
        }}
        onReject={handleReject}
      >
        <FileInputDropzone>
          <p data-slot="title">Drag a photo here</p>
          <p data-slot="hint">JPG, PNG, WebP, GIF or HEIC. Up to 20 MB.</p>
          <FileInputTrigger>{file ? 'Choose a different photo' : 'Choose a photo'}</FileInputTrigger>
        </FileInputDropzone>
        <FileInputList aria-label="Photo">
          <FileInputItem>
            {({ file: item }) => (
              <>
                <Preview file={item} />
                <span data-slot="name">{item.name}</span>
                <FileInputItemRemove>
                  <svg
                    aria-hidden="true"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M18 6 6 18M6 6l12 12" />
                  </svg>
                </FileInputItemRemove>
              </>
            )}
          </FileInputItem>
        </FileInputList>
      </FileInput>

      <Field name="description">
        <FieldLabel>Description</FieldLabel>
        <Textarea
          rows={3}
          maxLength={MAX_CHARS}
          placeholder="Tell us about this moment... (optional)"
          value={description}
          onValueChange={(value) => setDescription(value.slice(0, MAX_CHARS))}
        />
        <p className="pol-form-count" aria-hidden="true">
          {description.length} / {MAX_CHARS}
        </p>
      </Field>

      <Button type="submit" data-variant="solid" disabled={!file || loading}>
        {loading ? 'Uploading...' : 'Submit Photo'}
      </Button>

      <p role="alert" className="pol-form-error">
        {error}
      </p>
      <p role="status" className="pol-form-success">
        {success
          ? 'Photo submitted! It will appear on the bulletin board once approved. Thank you for sharing your story!'
          : ''}
      </p>
    </form>
  );
}
