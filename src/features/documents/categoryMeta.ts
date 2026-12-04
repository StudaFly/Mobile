import { colors } from '@/design-system/tokens';
import type { DocumentCategory } from './types/document.types';

export interface DocumentCategoryMeta {
  label: string;
  emoji: string;
  color: string;
  /** An expiry date is offered by default when adding a document of this category. */
  suggestsExpiry: boolean;
}

/** Display order of the sections (mockup: Identité, Visa & Admin, Assurance, Université). */
export const DOCUMENT_CATEGORIES: DocumentCategory[] = [
  'identity',
  'visa_admin',
  'insurance',
  'university',
  'other',
];

export const DOCUMENT_CATEGORY_META: Record<DocumentCategory, DocumentCategoryMeta> = {
  identity: { label: 'Identité', emoji: '🪪', color: colors.info, suggestsExpiry: true },
  visa_admin: { label: 'Visa & Admin', emoji: '📋', color: colors.purple, suggestsExpiry: true },
  insurance: { label: 'Assurance', emoji: '🛡', color: colors.success, suggestsExpiry: true },
  university: { label: 'Université', emoji: '🎓', color: colors.warning, suggestsExpiry: false },
  other: { label: 'Autre', emoji: '📁', color: colors.gray600, suggestsExpiry: false },
};
