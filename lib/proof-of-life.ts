const BUCKET_PATH = '/storage/v1/object/public/proof-of-life-photos/';
const FILE_NAME = /^[0-9a-f-]{36}\.(jpg|jpeg|png|webp|gif|heic)$/i;

export function extractPhotoFilename(url: string, supabaseUrl: string): string | null {
  if (typeof url !== 'string' || !supabaseUrl) return null;
  const prefix = `${supabaseUrl.replace(/\/$/, '')}${BUCKET_PATH}`;
  if (!url.startsWith(prefix)) return null;
  const name = url.slice(prefix.length);
  return FILE_NAME.test(name) ? name : null;
}

export function isProofOfLifePhotoUrl(url: string, supabaseUrl: string): boolean {
  return extractPhotoFilename(url, supabaseUrl) !== null;
}
