export type GuidePartSource = 'curated' | 'ai';

export interface GuideSection {
  key: string;
  title: string;
  content: string;
  source?: GuidePartSource;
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
  keyStepsSource?: GuidePartSource | null;
  emergencyContacts: Record<string, string>;
  usefulApps: string[];
  aiLocked?: boolean;
}

export interface DestinationTips {
  locale: string;
  saving: string[];
  cultural: string[];
  aiLocked?: boolean;
}
