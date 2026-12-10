import type {BlogPost} from './types.ts';

export type BlogPostUpdate = Pick<
  BlogPost,
  | 'title'
  | 'slug'
  | 'content'
  | 'excerpt'
  | 'category'
  | 'author'
  | 'featured_image'
  | 'published'
  | 'reading_time'
>;

const FIELDS: (keyof BlogPostUpdate)[] = [
  'title',
  'slug',
  'content',
  'excerpt',
  'category',
  'author',
  'featured_image',
  'published',
  'reading_time',
];

// Keeps only the fields an admin may change. Drops id, timestamps and unknown keys.
export function pickBlogUpdate(body: Record<string, unknown>): Partial<BlogPostUpdate> {
  const out: Record<string, unknown> = {};
  for (const key of FIELDS) {
    if (key in body) out[key] = body[key];
  }
  return out as Partial<BlogPostUpdate>;
}
