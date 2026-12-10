const DEFAULT_CAROUSEL_FOLDER_ID = '10mpnGFSKI0GDdAt4Gcgtk5vVVQN3qNNI';

export function carouselFolderId(): string {
  return process.env.GOOGLE_DRIVE_CAROUSEL_FOLDER_ID || DEFAULT_CAROUSEL_FOLDER_ID;
}

export function isDriveFileId(id: string): boolean {
  return /^[A-Za-z0-9_-]{10,100}$/.test(id);
}

export function isServableCarouselFile(
  meta: { parents?: string[] | null; mimeType?: string | null; trashed?: boolean | null },
  folderId: string,
): boolean {
  const mime = meta.mimeType ?? '';
  return (
    Array.isArray(meta.parents) &&
    meta.parents.includes(folderId) &&
    mime.startsWith('image/') &&
    mime !== 'image/svg+xml' &&
    meta.trashed !== true
  );
}

export function safeFileName(name: string): string {
  return name.replace(/[^\w.-]/g, '') || 'citychurch-photo';
}
