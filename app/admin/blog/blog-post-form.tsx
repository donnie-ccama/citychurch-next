'use client';

import { useId, useRef, useState } from 'react';
import { Button } from '@ui-sdk/react/button';
import { Field, FieldDescription, FieldLabel } from '@ui-sdk/react/field';
import {
  FileInput,
  FileInputDropzone,
  FileInputTrigger,
  type FileRejection,
} from '@ui-sdk/react/file-input';
import { Input } from '@ui-sdk/react/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
} from '@ui-sdk/react/select';
import { Switch, SwitchThumb } from '@ui-sdk/react/switch';
import { Textarea } from '@ui-sdk/react/textarea';
import type { BlogPost } from '@/lib/types';

type Category = BlogPost['category'];

const CATEGORIES: Category[] = ['Outreach', 'Documentary', 'Leadership', 'Community'];
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const NO_FILES: File[] = [];

export type BlogPostPayload = {
  title: string;
  slug: string;
  content: string;
  excerpt: string;
  category: Category;
  author: string;
  featured_image: string | null;
  published: boolean;
  reading_time: number;
};

type Props = {
  post: BlogPost | null;
  onSave: (payload: BlogPostPayload) => Promise<void>;
  onCancel: () => void;
  uploadImage: (file: File) => Promise<string | null>;
  onRejectImage: (rejected: FileRejection[]) => void;
};

function generateSlug(title: string) {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export default function BlogPostForm({
  post,
  onSave,
  onCancel,
  uploadImage,
  onRejectImage,
}: Props) {
  const headingId = useId();
  const [title, setTitle] = useState(post?.title ?? '');
  const [slug, setSlug] = useState(post?.slug ?? '');
  const [category, setCategory] = useState<Category>(post?.category ?? 'Outreach');
  const [author, setAuthor] = useState(post?.author ?? '');
  const [excerpt, setExcerpt] = useState(post?.excerpt ?? '');
  const [content, setContent] = useState(post?.content ?? '');
  const [readingTime, setReadingTime] = useState(post ? String(post.reading_time) : '');
  const [published, setPublished] = useState(post?.published ?? false);
  const [featuredImage, setFeaturedImage] = useState(post?.featured_image ?? '');
  const [featuredUploading, setFeaturedUploading] = useState(false);
  const [inlineUploading, setInlineUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const contentRef = useRef<HTMLTextAreaElement>(null);

  const handleTitleChange = (value: string) => {
    setTitle(value);
    if (!post) setSlug(generateSlug(value));
  };

  const handleFeaturedFiles = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setFeaturedUploading(true);
    const url = await uploadImage(file);
    if (url) setFeaturedImage(url);
    setFeaturedUploading(false);
  };

  const handleInlineFiles = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setInlineUploading(true);
    const url = await uploadImage(file);
    setInlineUploading(false);
    if (!url) return;
    const textarea = contentRef.current;
    const start = textarea?.selectionStart ?? content.length;
    const end = textarea?.selectionEnd ?? content.length;
    const markdown = `![${file.name}](${url})`;
    setContent((prev) => prev.substring(0, start) + markdown + prev.substring(end));
    requestAnimationFrame(() => {
      if (!textarea) return;
      textarea.focus();
      const position = start + markdown.length;
      textarea.setSelectionRange(position, position);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await onSave({
        title,
        slug,
        content,
        excerpt,
        category,
        author,
        featured_image: featuredImage || null,
        published,
        reading_time: parseInt(readingTime) || 0,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="blog-admin-card blog-admin-editor">
      <h2 id={headingId}>{post ? 'Edit Blog Post' : 'Create New Blog Post'}</h2>
      <form aria-labelledby={headingId} onSubmit={handleSubmit} className="blog-admin-form">
        <Field>
          <FieldLabel>Title</FieldLabel>
          <Input required value={title} onValueChange={handleTitleChange} />
        </Field>

        <Field>
          <FieldLabel>Slug</FieldLabel>
          <Input readOnly value={slug} className="blog-admin-mono" />
        </Field>

        <div className="blog-admin-row">
          <Field>
            <FieldLabel>Category</FieldLabel>
            <Select
              items={CATEGORIES}
              value={category}
              onValueChange={(value) => setCategory(value as Category)}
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
                {CATEGORIES.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                    <SelectItemIndicator>&#10003;</SelectItemIndicator>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel>Author</FieldLabel>
            <Input required value={author} onValueChange={setAuthor} />
          </Field>
        </div>

        <Field>
          <FieldLabel>Featured image</FieldLabel>
          <FileInput
            accept={IMAGE_TYPES}
            value={NO_FILES}
            disabled={featuredUploading}
            onValueChange={handleFeaturedFiles}
            onReject={onRejectImage}
          >
            {featuredImage ? (
              <div className="blog-admin-preview">
                {/* eslint-disable-next-line @next/next/no-img-element -- admin preview of an uploaded URL. next/image needs remote-domain config. */}
                <img src={featuredImage} alt="Featured preview" />
                <div className="blog-admin-actions">
                  <FileInputTrigger>
                    {featuredUploading ? 'Uploading…' : 'Replace image'}
                  </FileInputTrigger>
                  <Button data-variant="destructive" onClick={() => setFeaturedImage('')}>
                    Remove image
                  </Button>
                </div>
              </div>
            ) : (
              <FileInputDropzone className="blog-admin-dropzone">
                <p>{featuredUploading ? 'Uploading…' : 'Drag an image here, or choose one.'}</p>
                <FileInputTrigger>Choose image</FileInputTrigger>
              </FileInputDropzone>
            )}
          </FileInput>
          <FieldDescription>JPEG, PNG, WebP or GIF. Maximum 5 MB.</FieldDescription>
        </Field>

        <Field>
          <FieldLabel>Excerpt</FieldLabel>
          <Textarea value={excerpt} onValueChange={setExcerpt} className="blog-admin-excerpt" />
        </Field>

        <Field>
          <FieldLabel>Content (Markdown)</FieldLabel>
          <Textarea
            ref={contentRef}
            required
            value={content}
            onValueChange={setContent}
            className="blog-admin-mono blog-admin-content"
          />
        </Field>
        <FileInput
          accept={IMAGE_TYPES}
          value={NO_FILES}
          disabled={inlineUploading}
          onValueChange={handleInlineFiles}
          onReject={onRejectImage}
          className="blog-admin-inline-image"
        >
          <FileInputTrigger>
            {inlineUploading ? 'Uploading…' : 'Insert image in content'}
          </FileInputTrigger>
        </FileInput>

        <div className="blog-admin-row">
          <Field>
            <FieldLabel>Reading time (minutes)</FieldLabel>
            <Input type="number" min={0} value={readingTime} onValueChange={setReadingTime} />
          </Field>
          <Field className="blog-admin-switch">
            <FieldLabel>Published</FieldLabel>
            <FieldDescription>Show the post on the website when you save.</FieldDescription>
            <Switch checked={published} onCheckedChange={setPublished}>
              <SwitchThumb />
            </Switch>
          </Field>
        </div>

        <div className="blog-admin-actions">
          <Button
            type="submit"
            data-variant="solid"
            disabled={saving}
            focusableWhenDisabled
            aria-busy={saving || undefined}
          >
            {post ? 'Update Post' : 'Save Post'}
          </Button>
          <Button onClick={onCancel}>Cancel</Button>
        </div>
      </form>
    </div>
  );
}
