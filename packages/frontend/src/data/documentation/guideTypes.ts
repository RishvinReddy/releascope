export type GuideCategory =
  | 'Overview & Foundations'
  | 'User Guide'
  | 'Developer Documentation'
  | 'Operations & Reference';

export type AudienceTag =
  | 'New Users'
  | 'Developers & DevOps'
  | 'Technical Evaluators';

export interface GuideCallout {
  type: 'note' | 'tip' | 'warning' | 'security';
  title: string;
  text: string;
}

export interface GuideCodeSnippet {
  label: string;
  language: 'bash' | 'json' | 'typescript' | 'yaml' | 'http' | 'sql' | 'env' | string;
  code: string;
}

export interface GuideDiagramNode {
  id?: string;
  title: string;
  detail: string;
  tone?: 'neutral' | 'blue' | 'teal' | 'dark';
}

export interface GuideDiagramEdge {
  from: string;
  to: string;
  label?: string;
}

export interface GuideDiagram {
  title: string;
  caption?: string;
  direction?: 'LR' | 'TD';
  nodes: GuideDiagramNode[];
  edges?: GuideDiagramEdge[];
  mermaidSource?: string;
}

export interface GuideTable {
  title?: string;
  columns: string[];
  rows: string[][];
}

export interface GuideApiParameter {
  name: string;
  location: 'path' | 'query' | 'body';
  type: string;
  required: boolean;
  description: string;
}

export interface GuideApiEndpoint {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  summary: string;
  auth?: string;
  parameters?: GuideApiParameter[];
  requestExample?: string;
  responseExample?: string;
  statusCodes?: Array<{ code: number; meaning: string }>;
}

export interface GuideSection {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  steps?: string[];
  code?: GuideCodeSnippet;
  callout?: GuideCallout;
  diagram?: GuideDiagram;
  table?: GuideTable;
  endpoints?: GuideApiEndpoint[];
}

export interface GuideErrorEntry {
  code: string;
  cause: string;
  fix: string;
  symptoms?: string;
  verification?: string;
}

export interface GuideArticle {
  slug: string;
  order: string;
  category: GuideCategory;
  audience: AudienceTag[];
  title: string;
  summary: string;
  statusLabel: string;
  version: string;
  lastReviewed: string;
  readingMinutes: number;
  appRoute?: string;
  appRouteLabel?: string;
  keywords: string[];
  prerequisites: string[];
  sections: GuideSection[];
  commonErrors?: GuideErrorEntry[];
  relatedSlugs: string[];
}
