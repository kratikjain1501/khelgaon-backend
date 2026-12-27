import type { SiteContentType } from '../../common/constants/site-content.constants';

export type SiteContentRow = {
  contentId: number;
  contentType: SiteContentType;
  title: string;
  description: string;
  imageUrl: string | null;
  sportsId?: number | null;
  sportsName?: string | null;
  achievementCategory?: string | null;
  achievementLevel?: string | null;
  tournamentName?: string | null;
  additionalImageUrls?: unknown;
  createdOn: Date | null;
  isActive?: number;
  modifiedOn?: Date | null;
};

export function parseAdditionalImageUrls(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter((entry): entry is string => typeof entry === 'string')
    .map((url) => url.trim())
    .filter(Boolean);
}

export function mergePublicImageUrls(
  imageUrl: string | null,
  additionalImageUrls: unknown,
): string[] {
  const cover = imageUrl?.trim() ?? '';
  const extras = parseAdditionalImageUrls(additionalImageUrls).filter(
    (url) => url !== cover,
  );

  if (!cover && extras.length === 0) {
    return [];
  }

  return cover ? [cover, ...extras] : extras;
}

export function toPublicSiteContentItem(row: SiteContentRow) {
  const imageUrls = mergePublicImageUrls(
    row.imageUrl,
    row.additionalImageUrls,
  );

  return {
    contentId: row.contentId,
    contentType: row.contentType,
    title: row.title,
    description: row.description,
    imageUrl: row.imageUrl,
    imageUrls: imageUrls.length > 0 ? imageUrls : undefined,
    sportsId: row.sportsId ?? null,
    sportsName: row.sportsName?.trim() || null,
    achievementCategory: row.achievementCategory?.trim() || null,
    achievementLevel: row.achievementLevel ?? null,
    tournamentName: row.tournamentName?.trim() || null,
    createdOn: row.createdOn?.toISOString() ?? null,
  };
}

export function toManagedSiteContentItem(row: SiteContentRow) {
  const additionalImageUrls = parseAdditionalImageUrls(
    row.additionalImageUrls,
  );

  return {
    ...toPublicSiteContentItem(row),
    isActive: row.isActive ?? 1,
    modifiedOn: row.modifiedOn?.toISOString() ?? null,
    additionalImageUrls,
  };
}