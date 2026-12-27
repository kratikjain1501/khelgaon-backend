/** Website content managed by admins: achievements and gallery activities. */
export const SITE_CONTENT_TYPES = ['achievement', 'activity'] as const;

export type SiteContentType = (typeof SITE_CONTENT_TYPES)[number];

export const ACHIEVEMENT_LEVELS = [
  'district',
  'state',
  'national',
  'international',
] as const;

export type AchievementLevel = (typeof ACHIEVEMENT_LEVELS)[number];

export const IMAGE_URL_PATTERN = /^https?:\/\/\S+$/i;
export const IMAGE_URL_MESSAGE =
  'Image link must start with http:// or https://';
export const IMAGE_URL_MAX_LENGTH = 2048;
