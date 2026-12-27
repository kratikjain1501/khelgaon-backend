export const MEDIA_MAX_UPLOAD_BYTES = 1024 * 1024;

export const MEDIA_ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export type MediaUploadPurpose =
  | 'student_profile'
  | 'achievement'
  | 'gallery'
  | 'member'
  | 'coach';

export const MEDIA_UPLOAD_PURPOSES: MediaUploadPurpose[] = [
  'student_profile',
  'achievement',
  'gallery',
  'member',
  'coach',
];

export const ADMIN_MEDIA_UPLOAD_PURPOSES = [
  'achievement',
  'gallery',
  'member',
  'coach',
] as const satisfies readonly MediaUploadPurpose[];

export type AdminMediaUploadPurpose =
  (typeof ADMIN_MEDIA_UPLOAD_PURPOSES)[number];

export function mediaFolderForPurpose(purpose: MediaUploadPurpose) {
  switch (purpose) {
    case 'student_profile':
      return 'khelgaon/students';
    case 'achievement':
      return 'khelgaon/achievements';
    case 'gallery':
      return 'khelgaon/gallery';
    case 'member':
      return 'khelgaon/members';
    case 'coach':
      return 'khelgaon/coaches';
    default:
      return 'khelgaon/misc';
  }
}