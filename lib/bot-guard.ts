export const BOT_REJECT_MESSAGE =
  'We could not send your form. Call (806) 371-0089 or email info@citykid.me.';

type BotCheck = () => Promise<{ isBot: boolean }>;

async function checkWithBotId() {
  const { checkBotId } = await import('botid/server');
  return checkBotId();
}

// Call first in each public POST handler. Returns a 403 response for bots, else null.
export async function rejectBots(check: BotCheck = checkWithBotId): Promise<Response | null> {
  const { isBot } = await check();
  if (!isBot) return null;
  return Response.json({ error: BOT_REJECT_MESSAGE }, { status: 403 });
}
