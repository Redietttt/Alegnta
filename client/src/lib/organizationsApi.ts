import type {
  CreateServicePayload,
  OrganizationDashboardData,
  OrganizationDocument,
  OrganizationProfile,
  OrganizationService,
  OrganizationsMeta,
  PublicDirectoryResponse,
  RegisterOrganizationPayload,
  UpdateOrganizationProfilePayload,
  UpdateServicePayload,
} from '../types/organizations';

export interface ValidationFieldError {
  path: string;
  code: string;
}

export class OrgApiError extends Error {
  status: number;
  code: string;
  fields: ValidationFieldError[];

  constructor(
    message: string,
    status: number,
    code = 'request_failed',
    fields: ValidationFieldError[] = [],
  ) {
    super(message);
    this.name = 'OrgApiError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

async function parseError(response: Response): Promise<OrgApiError> {
  let code = 'request_failed';
  let fields: ValidationFieldError[] = [];
  try {
    const body = (await response.json()) as {
      error?: string;
      fields?: ValidationFieldError[];
    };
    if (typeof body.error === 'string') code = body.error;
    if (Array.isArray(body.fields)) fields = body.fields;
  } catch {
    // Non-JSON response keeps default error code.
  }
  return new OrgApiError(code, response.status, code, fields);
}

async function jsonRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    method: init.method ?? 'GET',
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers ?? {}),
    },
    body: init.body,
  });

  if (!response.ok) {
    throw await parseError(response);
  }

  return (await response.json()) as T;
}

export function fetchOrganizationsMeta() {
  return jsonRequest<OrganizationsMeta>('/api/organizations/meta');
}

export function fetchPublicOrganizationsDirectory(filters: {
  type?: string;
  region?: string;
  language?: string;
  q?: string;
} = {}) {
  const params = new URLSearchParams();
  if (filters.type) params.set('type', filters.type);
  if (filters.region) params.set('region', filters.region);
  if (filters.language) params.set('language', filters.language);
  if (filters.q) params.set('q', filters.q);
  const query = params.toString();
  return jsonRequest<PublicDirectoryResponse>(
    `/api/organizations/directory${query ? `?${query}` : ''}`,
  );
}

export async function registerOrganization(payload: RegisterOrganizationPayload) {
  const res = await jsonRequest<{ organization: OrganizationProfile }>(
    '/api/organizations/register',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
  return res.organization;
}

export async function loginOrganization(email: string, password: string) {
  const res = await jsonRequest<{ organization: OrganizationProfile }>(
    '/api/organizations/login',
    {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    },
  );
  return res.organization;
}

export function logoutOrganization() {
  return jsonRequest<{ ok: boolean }>('/api/organizations/logout', {
    method: 'POST',
  });
}

export function fetchOrgMe() {
  return jsonRequest<OrganizationDashboardData>('/api/org/me');
}

export async function updateOrgProfile(payload: UpdateOrganizationProfilePayload) {
  const res = await jsonRequest<{ organization: OrganizationProfile }>('/api/org/profile', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return res.organization;
}

export async function uploadOrgDocument(file: File, label?: string) {
  const formData = new FormData();
  formData.append('file', file);
  if (label && label.trim()) {
    formData.append('label', label.trim());
  }

  const response = await fetch('/api/org/documents', {
    method: 'POST',
    credentials: 'include',
    body: formData,
  });

  if (!response.ok) {
    throw await parseError(response);
  }

  const data = (await response.json()) as { document: OrganizationDocument };
  return data.document;
}

export async function fetchOrgDocumentBlob(docId: string) {
  const response = await fetch(`/api/org/documents/${docId}`, {
    credentials: 'include',
  });
  if (!response.ok) {
    throw await parseError(response);
  }
  return response.blob();
}

export function deleteOrgDocument(docId: string) {
  return jsonRequest<{ deleted: boolean; id: string }>(`/api/org/documents/${docId}`, {
    method: 'DELETE',
  });
}

export async function createOrgService(payload: CreateServicePayload) {
  const res = await jsonRequest<{ service: OrganizationService }>('/api/org/services', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.service;
}

export async function updateOrgService(serviceId: string, payload: UpdateServicePayload) {
  const res = await jsonRequest<{ service: OrganizationService }>(
    `/api/org/services/${serviceId}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
  );
  return res.service;
}

export function deleteOrgService(serviceId: string) {
  return jsonRequest<{ deleted: boolean; id: string }>(`/api/org/services/${serviceId}`, {
    method: 'DELETE',
  });
}
