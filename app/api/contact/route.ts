import { after, NextRequest, NextResponse } from 'next/server';
import { rejectBots } from '@/lib/bot-guard';
import { createServerClient } from '@/lib/supabase-server';
import { splitFullName, syncWebsiteFormToCrm } from '@/lib/website-crm';

export async function POST(request: NextRequest) {
  const botResponse = await rejectBots();
  if (botResponse) return botResponse;
  try {
    const { name, email, message } = await request.json();

    if (!name || !email || !message) {
      return NextResponse.json(
        { error: 'All fields are required' },
        { status: 400 }
      );
    }

    if (!email.includes('@') || !email.includes('.')) {
      return NextResponse.json(
        { error: 'Please enter a valid email address' },
        { status: 400 }
      );
    }

    const supabase = createServerClient();
    const { error: dbError } = await supabase.from('contacts').insert({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      message: message.trim(),
      source: 'website',
    });

    if (dbError) {
      console.error('[Contact DB Error]', dbError);
      return NextResponse.json({ error: 'Failed to save' }, { status: 500 });
    }

    after(() =>
      syncWebsiteFormToCrm({
        form: 'CONTACT',
        ...splitFullName(name),
        email,
        details: [message],
      }).catch((err) => console.error('[CRM Sync Error - Contacts]', err))
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[Contact API Error]', error);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}
