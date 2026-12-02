export type AssistantTargetKind = 'site' | 'path' | 'product_detail' | 'product';

export type AssistantActionType = 'internal_link' | 'open_consultation';

export interface AssistantAction {
  type: AssistantActionType;
  label: string;
  url?: string;
}

export interface AssistantFAQItem {
  id: string;
  question: string;
  answer: string;
  action?: AssistantAction | null;
}

export interface AssistantPayload {
  enabled: boolean;
  intro: string;
  typingEnabled: boolean;
  autoDismissSeconds: number;
  faqs: AssistantFAQItem[];
}

export interface AssistantProductContext {
  id: string;
  slug: string;
  name: string;
  sku: string;
}

export interface PublicAssistantConfig {
  enabled: boolean;
  locale: string;
  scope?: AssistantTargetKind;
  targetKey?: string;
  resolvedPath: string;
  intro?: string;
  typingEnabled: boolean;
  autoDismissSeconds: number;
  faqs: AssistantFAQItem[];
  productContext?: AssistantProductContext;
}

export interface AdminAssistantConfig {
  id: string;
  locale: 'vi-VN' | 'en-US';
  targetKind: AssistantTargetKind;
  targetKey: string;
  targetLabel: string;
  resolvedPath: string;
  draft: AssistantPayload;
  published?: AssistantPayload | null;
  status: 'published' | 'draft' | 'disabled';
  revision: number;
  publishedAt?: string | null;
  updatedBy?: string | null;
  updatedByEmail?: string | null;
  createdAt: string;
  updatedAt: string;
}
