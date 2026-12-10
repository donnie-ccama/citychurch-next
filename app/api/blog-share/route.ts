import { NextRequest, NextResponse } from 'next/server';
import { rejectBots } from '@/lib/bot-guard';
import { createAdminClient } from '@/lib/supabase-admin';

export async function POST(req: NextRequest) {
  const botResponse = await rejectBots();
  if (botResponse) return botResponse;
  try {
    const { title, slug, platform, handle } = await req.json();

    if (!title || !slug || !platform) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    const { error: dbError } = await createAdminClient().from('blog_shares').insert({
      title,
      slug,
      platform,
      handle: handle || null,
    });

    if (dbError) {
      console.error('[blog-share] DB Error:', dbError);
      return NextResponse.json({ error: 'Failed to save' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[blog-share] Error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
