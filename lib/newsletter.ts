export const NEWSLETTER_TAGS = [
  'website-signup-2026',
  'summer-mission-2026-impact-report',
] as const;

export function pickNewsletterTag(input: unknown): string {
  return NEWSLETTER_TAGS.find((tag) => tag === input) ?? NEWSLETTER_TAGS[0];
}
