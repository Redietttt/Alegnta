export interface SafetyCategory {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
}

export interface TransportType {
  id: string;
  label: string;
}

/** One public aggregate of incident reports a moderator approved for aggregation. */
export interface IncidentSummaryGroup {
  category: string;
  categoryLabel: string;
  transportType: string | null;
  transportLabel: string;
  reportCount: number;
  lastApprovedAt: string;
}

export interface IncidentSummaryResponse {
  generatedAt: string;
  windowDays: number;
  threshold: number;
  groups: IncidentSummaryGroup[];
}

/** One aggregated, moderated group of reports in an approximate map area. */
export interface SafetyArea {
  id: string;
  areaKey: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  category: string;
  transportType: string;
  reportCount: number;
  lastReportedAt: string;
  isDemo: boolean;
}

export interface SafetyMapResponse {
  generatedAt: string;
  threshold: number;
  windowDays: number;
  gridSizeMeters: number;
  demoDataPresent: boolean;
  categories: SafetyCategory[];
  transportTypes: TransportType[];
  areas: SafetyArea[];
}

export interface LocationPoint {
  lat: number;
  lng: number;
  label: string;
  source: 'map' | 'area';
  areaId?: string;
}

export interface NewReportPayload {
  category: string;
  transportType: string;
  note?: string;
  location: { lat: number; lng: number };
}

export interface ReportReceipt {
  report: {
    id: number;
    status: string;
    submittedAt: string;
    approximateArea: string;
  };
  message: string;
}
