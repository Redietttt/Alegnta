export type GuideLanguage = 'en' | 'am';

export interface LocalisedText {
  en: string;
  am: string;
}

export interface FirstHoursTimeOption {
  id: 'under_24h' | '24_48h' | '48_72h' | 'over_72h' | 'unsure';
  label: LocalisedText;
  framing: LocalisedText;
}

export interface FirstHoursSection {
  id: string;
  title: LocalisedText;
  summary: LocalisedText;
  points: Record<GuideLanguage, string[]>;
  reviewStatus: string;
}

export interface FirstHoursGuide {
  version: string;
  reviewStatus: string;
  reviewNote: LocalisedText;
  disclaimer: LocalisedText;
  afterSeventyTwoHours: LocalisedText;
  privacy: LocalisedText;
  directoryNote: LocalisedText;
  timeOptions: FirstHoursTimeOption[];
  sections: FirstHoursSection[];
}

export interface SupportDirectoryEntry {
  id: string;
  name: string;
  nameAm: string | null;
  serviceType: string;
  serviceLabel: string;
  area: string | null;
  address: string | null;
  phone: string | null;
  hours: string | null;
  languages: string[];
  services: string | null;
  verifiedAt: string | null;
}

export interface SupportDirectory {
  entries: SupportDirectoryEntry[];
  verifiedCount: number;
  serviceTypes: { id: string; label: string; labelAm: string }[];
  note: LocalisedText;
}

export interface FirstHoursResponse {
  guide: FirstHoursGuide;
  directory: SupportDirectory;
  generatedAt: string;
}
