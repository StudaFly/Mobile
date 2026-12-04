export interface GuideSection {
  key: string;
  title: string;
  content: string;
}

export interface GuideStep {
  title: string;
  description: string;
  timing: string;
}

export type GuideSource = 'curated' | 'mixed' | 'ai';

export interface DestinationGuide {
  destinationId: string;
  city: string;
  country: string;
  locale?: string;
  source?: GuideSource;
  sections: GuideSection[];
  tips: string[];
  keySteps: GuideStep[];
  emergencyContacts: Record<string, string>;
  usefulApps: string[];
}

export interface DestinationTips {
  locale: string;
  saving: string[];
  cultural: string[];
}
