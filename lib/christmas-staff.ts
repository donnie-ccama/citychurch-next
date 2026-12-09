import 'server-only';
import { createSupabaseSSR } from '@/lib/supabase-ssr';
import { emailAllowed } from '@/lib/christmas-ticket-security';
export async function christmasStaff() {
  const db = await createSupabaseSSR();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return null;
  const admin = emailAllowed(user.email, process.env.ADMIN_EMAILS ?? process.env.ADMIN_EMAIL);
  return admin || emailAllowed(user.email,process.env.CHRISTMAS_CHECKIN_EMAILS) ? { id:user.id, email:user.email!, admin } : null;
}
