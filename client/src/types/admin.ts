export type IncidentStatus =
  | 'pending_review'
  | 'reviewed'
  | 'approved_for_aggregation'
  | 'rejected';

/** Queue row: non-sensitive columns only. */
export interface AdminReportSummary {
  id: string;
  referenceCode: string;
  category: string;
  transportType: string | null;
  timeOfDay: string | null;
  occurredOn: string | null;
  locale: string;
  status: IncidentStatus;
  createdAt: string;
  hasJourneyFingerprint: boolean;
  journeyTransportMode: string | null;
  similarRecent: number;
}

export interface AdminReportPage {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  items: AdminReportSummary[];
}

export interface AdminJourneyDetail {
  transportMode: string;
  journeyMinutes: number | null;
  vehicleColor: string | null;
  routeOrDestination: string | null;
  boardingLocation: string | null;
  dropOffLocation: string | null;
  vehicleDescription: string | null;
  registrationNumber: string | null;
}

/** Decrypted report returned by the single-report review endpoint. */
export interface AdminReportDetail {
  id: string;
  referenceCode: string;
  category: string;
  transportType: string | null;
  timeOfDay: string | null;
  occurredOn: string | null;
  locale: string;
  status: IncidentStatus;
  createdAt: string;
  description: string | null;
  approximateLocation: string | null;
  preciseLocation: string | null;
  journey: AdminJourneyDetail | null;
}

export interface AdminSession {
  ok: boolean;
  actor: string;
  statuses: IncidentStatus[];
  categories: string[];
  transports: string[];
  journeyModes: string[];
  vehicleColors: string[];
}

export interface AdminFilters {
  status: string;
  category: string;
  transport: string;
  from: string;
  to: string;
}

export interface StatusUpdateResult {
  unchanged: boolean;
  referenceCode: string;
  status: IncidentStatus;
}

export type AuditAction = 'report_viewed' | 'status_changed';

export interface AuditEntry {
  id: number;
  incidentId: string | null;
  referenceCode: string | null;
  action: AuditAction;
  fromStatus: string | null;
  toStatus: string | null;
  actor: string;
  createdAt: string;
}

export interface AuditPage {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  items: AuditEntry[];
}
