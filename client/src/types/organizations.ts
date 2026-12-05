export type OrganizationType =
  | 'womens_support'
  | 'charity'
  | 'ngo'
  | 'legal_aid'
  | 'healthcare'
  | 'counselling'
  | 'shelter'
  | 'hotline'
  | 'other';

export type VerificationStatus = 'pending_verification' | 'verified' | 'rejected';

export type ServiceCategory =
  | 'medical'
  | 'psychological'
  | 'legal'
  | 'shelter'
  | 'hotline'
  | 'womens_support'
  | 'counselling'
  | 'other';

export interface MetaOption {
  id: string;
  label: string;
  labelAm: string;
}

export interface OrganizationsMeta {
  organizationTypes: MetaOption[];
  serviceCategories: MetaOption[];
  verificationStatuses: VerificationStatus[];
}

export interface OrganizationService {
  id: string;
  organizationId: string;
  title: string;
  category: ServiceCategory;
  categoryLabel: string;
  categoryLabelAm: string;
  description: string;
  availabilityHours: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  languages: string[];
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OrganizationDocument {
  id: string;
  originalFilename: string;
  mimeType: string;
  fileSize: number;
  documentLabel: string | null;
  uploadedAt: string;
}

export interface OrganizationProfile {
  id: string;
  accountEmail: string;
  name: string;
  nameAm: string | null;
  organizationType: OrganizationType;
  organizationTypeLabel: string;
  organizationTypeLabelAm: string;
  registrationInfo: string | null;
  hasRegistrationInfo: boolean;
  description: string;
  region: string;
  city: string;
  physicalAddress: string;
  contactEmail: string;
  contactPhone: string;
  websiteOrSocial: string | null;
  servicesOffered: string[];
  languagesSupported: string[];
  verificationStatus: VerificationStatus;
  verificationNotes: string | null;
  verifiedAt: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrganizationDashboardData {
  organization: OrganizationProfile;
  documents: OrganizationDocument[];
  services: OrganizationService[];
}

export interface PublicOrganizationEntry {
  id: string;
  name: string;
  nameAm: string | null;
  organizationType: OrganizationType;
  organizationTypeLabel: string;
  organizationTypeLabelAm: string;
  description: string;
  region: string;
  city: string;
  physicalAddress: string;
  contactEmail: string;
  contactPhone: string;
  websiteOrSocial: string | null;
  servicesOffered: string[];
  languagesSupported: string[];
  verifiedAt: string | null;
  publishedServices: OrganizationService[];
}

export interface PublicDirectoryResponse {
  organizations: PublicOrganizationEntry[];
  total: number;
  generatedAt: string;
}

export interface RegisterOrganizationPayload {
  accountEmail: string;
  password: string;
  organizationName: string;
  organizationNameAm?: string;
  organizationType: OrganizationType;
  registrationInfo?: string;
  description: string;
  region: string;
  city: string;
  physicalAddress: string;
  contactEmail: string;
  contactPhone: string;
  websiteOrSocial?: string;
  servicesOffered: string[];
  languagesSupported: string[];
}

export interface UpdateOrganizationProfilePayload {
  organizationName?: string;
  organizationNameAm?: string | null;
  organizationType?: OrganizationType;
  registrationInfo?: string | null;
  description?: string;
  region?: string;
  city?: string;
  physicalAddress?: string;
  contactEmail?: string;
  contactPhone?: string;
  websiteOrSocial?: string | null;
  servicesOffered?: string[];
  languagesSupported?: string[];
}

export interface CreateServicePayload {
  title: string;
  category: ServiceCategory;
  description: string;
  availabilityHours?: string;
  contactPhone?: string;
  contactEmail?: string;
  languages?: string[];
  isPublished?: boolean;
}

export interface UpdateServicePayload {
  title?: string;
  category?: ServiceCategory;
  description?: string;
  availabilityHours?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
  languages?: string[];
  isPublished?: boolean;
}

export interface AdminOrganizationSummary {
  id: string;
  name: string;
  nameAm: string | null;
  organizationType: OrganizationType;
  region: string;
  city: string;
  contactEmail: string;
  contactPhone: string;
  hasRegistrationInfo: boolean;
  verificationStatus: VerificationStatus;
  verificationNotes: string | null;
  verifiedAt: string | null;
  reviewedAt: string | null;
  createdAt: string;
  documentCount: number;
  serviceCount: number;
}

export interface AdminOrganizationPage {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  items: AdminOrganizationSummary[];
}

export interface AdminOrganizationDetail {
  organization: OrganizationProfile;
  documents: OrganizationDocument[];
  services: OrganizationService[];
}
