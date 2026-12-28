export type JobCategory = 'Vibe Code' | 'BE' | 'SKIP';

export interface RawJob {
  title: string;
  url: string;
  snippet: string;
  source: string;
  queryCategoryHint?: 'Vibe Code' | 'BE';
  publishedHint?: string;
}

export interface ClassifiedJob {
  category: JobCategory;
  title: string;
  company: string;
  salary: string;
  location: string;
  techStack: string;
  hrEmail: string;
  source: string;
  url: string;
  fitScore: number;
  summary: string;
  collectedAt: string;
}
