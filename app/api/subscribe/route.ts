import { after, NextRequest, NextResponse } from 'next/server';
import { rejectBots } from '@/lib/bot-guard';
import { pickNewsletterTag } from '@/lib/newsletter';
import { createServerClient } from '@/lib/supabase-server';
import { syncNewsletterSignupToCrm } from '@/lib/website-crm';

/**
 * POST /api/subscribe
 * Adds a subscriber to:
 *   1. Supabase `subscribers` table (primary store)
 *   2. Mailchimp "Citychurch Website Subscribers" audience
 *   3. Citychurch CRM "Newsletter subscribers" list
 *
 * Required environment variables (set in Vercel):
 *   MAILCHIMP_API_KEY — Your Mailchimp API key (e.g., xxxxxxx-us21)
 *   CRM_NEWSLETTER_WEBHOOK_URL, CRM_WEBSITE_WEBHOOK_SECRET
 *
 * Audience: Citychurch Website Subscribers
 * Audience ID: 4fed0cb6a0
 * Server: us21
 */

export async function POST(request: NextRequest) {
  const botResponse = await rejectBots();
  if (botResponse) return botResponse;
  try {
    const body = await request.json();
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const firstName = typeof body.firstName === 'string' ? body.firstName : undefined;
    const tag = pickNewsletterTag(body.tag);

    if (!email || !email.includes('@')) {
      return NextResponse.json({ error: 'Valid email required' }, { status: 400 });
    }

    // --- 1. Save to Supabase ---
    const supabase = createServerClient();
    const { error: dbError } = await supabase.from('subscribers').upsert(
      {
        email,
        first_name: firstName?.trim() || null,
        tag,
        source: 'website',
      },
      { onConflict: 'email' }
    );

    if (dbError) {
      console.error('[Subscribers DB Error]', dbError.code);
      // Don't fail — continue to Mailchimp
    }

    // --- 2. Send to Mailchimp ---
    const API_KEY = process.env.MAILCHIMP_API_KEY;
    const AUDIENCE_ID = process.env.MAILCHIMP_AUDIENCE_ID || '4fed0cb6a0';
    const SERVER = process.env.MAILCHIMP_SERVER || 'us21';

    if (!API_KEY) {
      console.log('[Email Signup] MAILCHIMP_API_KEY not set');
    } else {
      const url = `https://${SERVER}.api.mailchimp.com/3.0/lists/${AUDIENCE_ID}/members`;

      const data: Record<string, unknown> = {
        email_address: email,
        status: 'pending',
        merge_fields: {} as Record<string, string>,
        tags: [tag],
      };

      if (firstName) {
        (data.merge_fields as Record<string, string>).FNAME = firstName;
      }

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `apikey ${API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      const result = await response.json();

      if (!response.ok && result.title !== 'Member Exists') {
        console.error('[Mailchimp Error]', response.status, result.title);
        return NextResponse.json({ error: 'Subscription failed' }, { status: 500 });
      }
    }

    // --- 3. Add to the CRM newsletter list ---
    after(() =>
      syncNewsletterSignupToCrm({
        email,
        firstName,
        tag,
      }).catch((err) => console.error('[CRM Sync Error - Subscribers]', err instanceof Error ? err.name : 'unknown'))
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[Subscribe API Error]', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}
