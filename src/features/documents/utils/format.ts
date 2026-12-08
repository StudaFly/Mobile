import { colors } from '@/design-system/tokens';
import { DOCUMENT_CATEGORIES } from '../categoryMeta';
import type { DocumentCategory, DocumentStatus, UserDocument } from '../types/document.types';

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

/** "850 Ko", "2,4 Mo" (French units). */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`;
}

/** "15 janv." (adds the year when it is not the current one). */
export function formatShortDate(iso: string, now: Date = new Date()): string {
  const date = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  const base = `${date.getDate()} ${MONTHS[date.getMonth()]}`;
  return date.getFullYear() === now.getFullYear() ? base : `${base} ${date.getFullYear()}`;
}

/** "15 janvier 2027" for an expiry date (YYYY-MM-DD). */
export function formatLongDate(iso: string): string {
  const LONG = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number);
  return `${day} ${LONG[month - 1]} ${year}`;
}

/** YYYY-MM-DD in the local time zone (what the API expects for a date). */
export function toISODate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export interface StatusInfo {
  /** Never the colour alone: an icon and a text go with it. */
  icon: string;
  color: string;
  bg: string;
  label: string;
  /** Short text shown next to the size and date, when useful. */
  hint: string | null;
}

export function statusInfo(status: DocumentStatus, daysUntilExpiry: number | null): StatusInfo {
  switch (status) {
    case 'expired':
      return { icon: 'OctagonAlert', color: colors.danger, bg: colors.dangerLight, label: 'Expiré', hint: 'Expiré' };
    case 'expiring_soon': {
      const days = daysUntilExpiry ?? 0;
      const hint = days === 0 ? "Expire aujourd'hui" : days === 1 ? 'Expire demain' : `Expire dans ${days} j`;
      return { icon: 'TriangleAlert', color: colors.warning, bg: colors.warningLight, label: 'Bientôt expiré', hint };
    }
    case 'valid':
      return { icon: 'Check', color: colors.success, bg: colors.successLight, label: 'Valide', hint: null };
    default:
      return { icon: 'Check', color: colors.success, bg: colors.successLight, label: "Sans date d'expiration", hint: null };
  }
}

export function isPdf(document: Pick<UserDocument, 'mimeType'>): boolean {
  return document.mimeType === 'application/pdf';
}

function normalize(value: string): string {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** Accent and case insensitive search on the name (local: also works offline). */
export function matchesSearch(document: UserDocument, query: string): boolean {
  const q = normalize(query.trim());
  return !q || normalize(document.displayName).includes(q);
}

export interface DocumentSection {
  category: DocumentCategory;
  documents: UserDocument[];
}

/** One section per category in display order; "Autre" only when it holds documents. While
 * searching, empty sections are hidden. */
export function groupByCategory(documents: UserDocument[], query = ''): DocumentSection[] {
  const searching = query.trim().length > 0;
  return DOCUMENT_CATEGORIES.map((category) => ({
    category,
    documents: documents
      .filter((d) => d.category === category && matchesSearch(d, query))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  })).filter((section) => (searching || section.category === 'other' ? section.documents.length > 0 : true));
}

/** "Scan_2027-01-15.jpg" style default names for camera / scanner shots. */
export function defaultFileName(prefix: string, extension: string, date: Date = new Date()): string {
  return `${prefix}_${toISODate(date)}.${extension}`;
}

/** The name without its extension, to prefill the "name" field. */
export function stripExtension(name: string): string {
  return name.replace(/\.(pdf|jpe?g|png|heic|heif)$/i, '');
}
