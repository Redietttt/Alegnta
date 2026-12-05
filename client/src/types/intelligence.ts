export type ProvenanceId =
  | 'moderator_approved'
  | 'community_submitted'
  | 'synthetic_demo';

export interface ProvenanceEntry {
  id: ProvenanceId;
  label: string;
  description: string;
}

/** One aggregated, thresholded group. Never a single report. */
export interface IntelligenceCluster {
  id: string;
  areaKey: string;
  lat: number;
  lng: number;
  category: string;
  categoryLabel: string;
  transportType: string | null;
  transportLabel: string;
  placeKind: string;
  placeKindLabel: string;
  reportCount: number;
  lastReportedOn: string | null;
  provenance: ProvenanceId;
}

export interface IntelligenceCount {
  id: string;
  label: string;
  count: number;
}

export interface PublicIntelligence {
  generatedAt: string;
  windowDays: number;
  threshold: number;
  method: {
    gridSizeMeters: number;
    crossTabulation: string;
    suppression: string;
  };
  provenance: ProvenanceEntry[];
  clusters: IntelligenceCluster[];
  byCategory: IntelligenceCount[];
  byTransport: IntelligenceCount[];
  byTimeOfDay: IntelligenceCount[];
  byJourneyMode: IntelligenceCount[];
  withheldGroupCount: number;
}

export interface AdminAnalyticsArea extends IntelligenceCluster {
  publicVisible: boolean;
}

export interface AdminAnalytics {
  generatedAt: string;
  windowDays: number;
  threshold: number;
  totals: {
    allReports: number;
    pendingReview: number;
    reviewed: number;
    approvedForAggregation: number;
    rejected: number;
    approvedInWindow: number;
    communityConcerns: number;
    demonstrationGroups: number;
  };
  publication: {
    threshold: number;
    windowDays: number;
    publishedGroups: number;
    withheldGroups: number;
  };
  byCategory: IntelligenceCount[];
  byTransport: IntelligenceCount[];
  byTimeOfDay: IntelligenceCount[];
  byMonth: { period: string; count: number }[];
  journeyModes: IntelligenceCount[];
  areas: AdminAnalyticsArea[];
  provenance: ProvenanceEntry[];
}
