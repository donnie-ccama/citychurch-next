import { cache } from 'react';
import { notFound } from 'next/navigation';
import { createServerClient } from '@/lib/supabase-server';
import { BlogPost } from '@/lib/types';

// PostgREST code for "no row" from .single().
const NO_ROW = 'PGRST116';

// One query and one rule for generateMetadata and the page.
// No row gives a 404. Any other error throws, so error.tsx shows
// and ISR does not cache a 404 after a short outage.
export const getPost = cache(async (slug: string): Promise<BlogPost> => {
  const supabase = createServerClient();
  const { data: post, error } = await supabase
    .from('blog_posts')
    .select('*')
    .eq('slug', slug)
    .eq('published', true)
    .single<BlogPost>();

  if (error && error.code !== NO_ROW) {
    throw new Error(`Blog post query failed: ${error.message}`);
  }
  if (!post) {
    notFound();
  }
  return post;
});
