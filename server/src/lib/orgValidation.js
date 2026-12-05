import { z } from 'zod';

export const ORGANIZATION_TYPES = Object.freeze([
  'womens_support',
  'charity',
  'ngo',
  'legal_aid',
  'healthcare',
  'counselling',
  'shelter',
  'hotline',
  'other',
]);

export const ORGANIZATION_TYPE_LABELS = Object.freeze({
  womens_support: { en: "Women's support organization", am: 'የሴቶች ድጋፍ ድርጅት' },
  charity: { en: 'Charity / humanitarian organization', am: 'የበጎ አድራጎት ድርጅት' },
  ngo: { en: 'NGO / civil society', am: 'መንግሥታዊ ያልሆነ ድርጅት (NGO)' },
  legal_aid: { en: 'Legal aid provider', am: 'የህግ ድጋፍ አገልግሎት' },
  healthcare: { en: 'Healthcare provider', am: 'የጤና አገልግሎት ሰጪ' },
  counselling: { en: 'Counselling organization', am: 'የምክር እና የስነ-ልቦና ድርጅት' },
  shelter: { en: 'Safe house / shelter', am: 'መጠለያ' },
  hotline: { en: 'Helpline / hotline service', am: 'የስልክ እርዳታ መስመር' },
  other: { en: 'Other support organization', am: 'ሌላ የድጋፍ ድርጅት' },
});

export const VERIFICATION_STATUSES = Object.freeze([
  'pending_verification',
  'verified',
  'rejected',
]);

export const SERVICE_CATEGORIES = Object.freeze([
  'medical',
  'psychological',
  'legal',
  'shelter',
  'hotline',
  'womens_support',
  'counselling',
  'other',
]);

export const SERVICE_CATEGORY_LABELS = Object.freeze({
  medical: { en: 'Medical care', am: 'የህክምና አገልግሎት' },
  psychological: { en: 'Psychological support', am: 'የስነ-ልቦና ድጋፍ' },
  legal: { en: 'Legal aid', am: 'የህግ ድጋፍ' },
  shelter: { en: 'Shelter / safe housing', am: 'መጠለያ' },
  hotline: { en: 'Telephone helpline', am: 'የስልክ ድጋፍ' },
  womens_support: { en: "Women's advocacy & support", am: 'የሴቶች ድጋፍ' },
  counselling: { en: 'Counselling', am: 'የምክር አገልግሎት' },
  other: { en: 'Other support service', am: 'ሌላ ድጋፍ' },
});

export const ALLOWED_DOCUMENT_MIMES = Object.freeze([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;
export const MAX_DOCUMENTS_PER_ORG = 5;

const optionalText = (max) =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.string().trim().max(max).optional(),
  );

const nullableOptionalText = (max) =>
  z.preprocess((value) => {
    if (value === null) return null;
    if (typeof value === 'string' && value.trim() === '') return null;
    return value;
  }, z.string().trim().max(max).nullable().optional());

const normalizedEmail = z
  .string()
  .trim()
  .toLowerCase()
  .email()
  .max(160);

const phoneSchema = z
  .string()
  .trim()
  .min(7)
  .max(30)
  .regex(/^[0-9+\-()\s]{7,30}$/)
  .refine((value) => (value.match(/\d/g) ?? []).length >= 7, {
    message: 'phone_digits_required',
  });

function isSafeHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const optionalSafeUrl = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().max(250).refine(isSafeHttpUrl, { message: 'invalid_url' }).optional(),
);

const nullableOptionalSafeUrl = z.preprocess((value) => {
  if (value === null) return null;
  if (typeof value === 'string' && value.trim() === '') return null;
  return value;
}, z.string().trim().max(250).refine(isSafeHttpUrl, { message: 'invalid_url' }).nullable().optional());

const stringTagList = (minItems, maxItems, maxItemLength) =>
  z
    .array(z.string().trim().min(2).max(maxItemLength))
    .min(minItems)
    .max(maxItems)
    .transform((items) => {
      const seen = new Set();
      const deduped = [];
      for (const item of items) {
        const key = item.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          deduped.push(item);
        }
      }
      return deduped;
    });

const passwordSchema = z
  .string()
  .min(8)
  .max(128)
  .refine((val) => /[A-Za-z]/.test(val) && /\d/.test(val), {
    message: 'password_complexity',
  });

export const orgRegisterSchema = z
  .object({
    accountEmail: normalizedEmail,
    password: passwordSchema,
    organizationName: z.string().trim().min(2).max(160),
    organizationNameAm: optionalText(160),
    organizationType: z.enum(ORGANIZATION_TYPES),
    registrationInfo: optionalText(500),
    description: z.string().trim().min(10).max(2000),
    region: z.string().trim().min(2).max(100),
    city: z.string().trim().min(2).max(100),
    physicalAddress: z.string().trim().min(4).max(240),
    contactEmail: normalizedEmail,
    contactPhone: phoneSchema,
    websiteOrSocial: optionalSafeUrl,
    servicesOffered: stringTagList(1, 20, 120),
    languagesSupported: stringTagList(1, 15, 60),
  })
  .strict();

export const orgLoginSchema = z
  .object({
    email: normalizedEmail,
    password: z.string().min(1).max(128),
  })
  .strict();

export const orgProfileUpdateSchema = z
  .object({
    organizationName: z.string().trim().min(2).max(160).optional(),
    organizationNameAm: nullableOptionalText(160),
    organizationType: z.enum(ORGANIZATION_TYPES).optional(),
    registrationInfo: nullableOptionalText(500),
    description: z.string().trim().min(10).max(2000).optional(),
    region: z.string().trim().min(2).max(100).optional(),
    city: z.string().trim().min(2).max(100).optional(),
    physicalAddress: z.string().trim().min(4).max(240).optional(),
    contactEmail: normalizedEmail.optional(),
    contactPhone: phoneSchema.optional(),
    websiteOrSocial: nullableOptionalSafeUrl,
    servicesOffered: stringTagList(1, 20, 120).optional(),
    languagesSupported: stringTagList(1, 15, 60).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'at_least_one_field_required',
  });

export const orgServiceSchema = z
  .object({
    title: z.string().trim().min(2).max(160),
    category: z.enum(SERVICE_CATEGORIES),
    description: z.string().trim().min(5).max(1500),
    availabilityHours: optionalText(160),
    contactPhone: z.preprocess(
      (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
      phoneSchema.optional(),
    ),
    contactEmail: z.preprocess(
      (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
      normalizedEmail.optional(),
    ),
    languages: stringTagList(0, 15, 60).optional().default([]),
    isPublished: z.boolean().optional().default(false),
  })
  .strict();

export const orgServiceUpdateSchema = z
  .object({
    title: z.string().trim().min(2).max(160).optional(),
    category: z.enum(SERVICE_CATEGORIES).optional(),
    description: z.string().trim().min(5).max(1500).optional(),
    availabilityHours: nullableOptionalText(160),
    contactPhone: z.preprocess((value) => {
      if (value === null) return null;
      if (typeof value === 'string' && value.trim() === '') return null;
      return value;
    }, phoneSchema.nullable().optional()),
    contactEmail: z.preprocess((value) => {
      if (value === null) return null;
      if (typeof value === 'string' && value.trim() === '') return null;
      return value;
    }, normalizedEmail.nullable().optional()),
    languages: stringTagList(0, 15, 60).optional(),
    isPublished: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'at_least_one_field_required',
  });

export const adminOrgVerificationSchema = z
  .object({
    status: z.enum(VERIFICATION_STATUSES),
    notes: nullableOptionalText(1000),
  })
  .strict();

export function sanitizeFilename(rawName) {
  const base = String(rawName || 'document')
    .split(/[\\/]/)
    .pop()
    ?.replace(/[^\w.\- ]+/g, '_')
    .trim();
  const cleaned = base && base.length > 0 ? base : 'document';
  return cleaned.slice(0, 120);
}

function matchesMagicBytes(buffer, mimeType) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return false;

  switch (mimeType) {
    case 'application/pdf':
      return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
    case 'image/png':
      return (
        buffer.length >= 8 &&
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
      );
    case 'image/jpeg':
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case 'image/webp':
      return (
        buffer.length >= 12 &&
        buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buffer.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    default:
      return false;
  }
}

export function validateUploadedDocument({ buffer, mimeType, filename }) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    return { error: 'document_empty' };
  }
  if (buffer.length > MAX_DOCUMENT_BYTES) {
    return { error: 'document_too_large' };
  }
  if (!ALLOWED_DOCUMENT_MIMES.includes(mimeType)) {
    return { error: 'unsupported_document_type' };
  }
  if (!matchesMagicBytes(buffer, mimeType)) {
    return { error: 'invalid_document_signature' };
  }

  return {
    buffer,
    mimeType,
    filename: sanitizeFilename(filename),
    size: buffer.length,
  };
}
