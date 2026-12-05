import { decryptField } from './encryption.js';
import {
  ORGANIZATION_TYPE_LABELS,
  SERVICE_CATEGORY_LABELS,
} from './orgValidation.js';

export function serializeService(row) {
  return {
    id: row.id,
    organizationId: row.organization_id,
    title: row.title,
    category: row.category,
    categoryLabel: SERVICE_CATEGORY_LABELS[row.category]?.en ?? row.category,
    categoryLabelAm: SERVICE_CATEGORY_LABELS[row.category]?.am ?? row.category,
    description: row.description,
    availabilityHours: row.availability_hours,
    contactPhone: row.contact_phone,
    contactEmail: row.contact_email,
    languages: row.languages ?? [],
    isPublished: Boolean(row.is_published),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function serializeDocumentMetadata(row) {
  return {
    id: row.id,
    originalFilename: row.original_filename,
    mimeType: row.mime_type,
    fileSize: row.file_size,
    documentLabel: row.document_label,
    uploadedAt: row.uploaded_at,
  };
}

/**
 * Public directory entry: contains ONLY verified organization public profile,
 * public contact info, and published support services. Never exposes account
 * email, password hash, registration/license info, documents, or review notes.
 */
export function serializePublicOrganization(row, publishedServices = []) {
  return {
    id: row.id,
    name: row.name,
    nameAm: row.name_am,
    organizationType: row.organization_type,
    organizationTypeLabel:
      ORGANIZATION_TYPE_LABELS[row.organization_type]?.en ?? row.organization_type,
    organizationTypeLabelAm:
      ORGANIZATION_TYPE_LABELS[row.organization_type]?.am ?? row.organization_type,
    description: row.description,
    region: row.region,
    city: row.city,
    physicalAddress: row.physical_address,
    contactEmail: row.contact_email,
    contactPhone: row.contact_phone,
    websiteOrSocial: row.website_or_social,
    servicesOffered: row.services_offered ?? [],
    languagesSupported: row.languages_supported ?? [],
    verifiedAt: row.verified_at,
    publishedServices: publishedServices.map(serializeService),
  };
}

/**
 * Private organization profile returned to the authenticated organization owner
 * or an authenticated administrator during verification review.
 */
export function serializeOrganizationPrivate(row) {
  let registrationInfo = null;
  if (row.registration_info_ciphertext) {
    registrationInfo = decryptField(
      row.registration_info_ciphertext,
      `org:${row.id}:registration_info`,
    );
  }

  return {
    id: row.id,
    accountEmail: row.email,
    name: row.name,
    nameAm: row.name_am,
    organizationType: row.organization_type,
    organizationTypeLabel:
      ORGANIZATION_TYPE_LABELS[row.organization_type]?.en ?? row.organization_type,
    organizationTypeLabelAm:
      ORGANIZATION_TYPE_LABELS[row.organization_type]?.am ?? row.organization_type,
    registrationInfo,
    hasRegistrationInfo: Boolean(row.has_registration_info),
    description: row.description,
    region: row.region,
    city: row.city,
    physicalAddress: row.physical_address,
    contactEmail: row.contact_email,
    contactPhone: row.contact_phone,
    websiteOrSocial: row.website_or_social,
    servicesOffered: row.services_offered ?? [],
    languagesSupported: row.languages_supported ?? [],
    verificationStatus: row.verification_status,
    verificationNotes: row.verification_notes,
    verifiedAt: row.verified_at,
    reviewedAt: row.reviewed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
