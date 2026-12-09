// Sends website form data to the Citychurch CRM workflows
// "Website forms to CRM" and "Newsletter subscriber from website".

export type WebsiteForm = 'CONTACT' | 'VISITOR' | 'EVENT_REGISTRATION';

export type WebsiteFormSubmission = {
  form: WebsiteForm;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  subject?: string;
  details: string[];
};

export type NewsletterSignup = {
  email: string;
  firstName?: string;
  tag: string;
};

export function splitFullName(fullName: string): { firstName: string; lastName: string } {
  const names = fullName.trim().split(/\s+/).filter(Boolean);
  const lastName = names.length > 1 ? (names.pop() ?? '') : '';
  return { firstName: names.join(' '), lastName };
}

export function buildWebsiteFormPayload(submission: WebsiteFormSubmission, secret: string) {
  return {
    secret,
    form: submission.form,
    firstName: submission.firstName.trim(),
    lastName: submission.lastName.trim(),
    email: submission.email.trim().toLowerCase(),
    phone: submission.phone?.trim() ?? '',
    subject: submission.subject?.trim() ?? '',
    // A blank line keeps each detail on its own line in the CRM note.
    details: submission.details.map((line) => line.trim()).filter(Boolean).join('\n\n').slice(0, 5000),
  };
}

export function buildNewsletterPayload(signup: NewsletterSignup, secret: string) {
  return {
    secret,
    email: signup.email.trim().toLowerCase(),
    firstName: signup.firstName?.trim() ?? '',
    tag: signup.tag,
  };
}

async function postToCrm(label: string, webhookUrl: string | undefined, body: Record<string, string>) {
  if (!webhookUrl || !body.secret) {
    console.warn(`[CRM Sync - ${label}] Not configured. Skipping.`);
    return;
  }

  const response = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(`CRM webhook failed: ${response.status} ${await response.text()}`);
  }
}

export async function syncWebsiteFormToCrm(submission: WebsiteFormSubmission): Promise<void> {
  const secret = process.env.CRM_WEBSITE_WEBHOOK_SECRET ?? '';
  await postToCrm(
    submission.form,
    process.env.CRM_WEBSITE_FORMS_WEBHOOK_URL,
    buildWebsiteFormPayload(submission, secret)
  );
}

export async function syncNewsletterSignupToCrm(signup: NewsletterSignup): Promise<void> {
  const secret = process.env.CRM_WEBSITE_WEBHOOK_SECRET ?? '';
  await postToCrm(
    'NEWSLETTER',
    process.env.CRM_NEWSLETTER_WEBHOOK_URL,
    buildNewsletterPayload(signup, secret)
  );
}
