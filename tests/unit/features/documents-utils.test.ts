import { AxiosError, AxiosHeaders } from 'axios';
import {
  defaultFileName,
  formatFileSize,
  formatLongDate,
  formatShortDate,
  groupByCategory,
  isPdf,
  matchesSearch,
  statusInfo,
  stripExtension,
  toISODate,
} from '../../../src/features/documents/utils/format';
import { documentErrorMessage } from '../../../src/features/documents/utils/errors';
import type { UserDocument } from '../../../src/features/documents/types/document.types';

const doc = (fields: Partial<UserDocument>): UserDocument => ({
  id: 'd',
  mobilityId: 'm',
  checklistTaskId: null,
  displayName: 'Doc',
  originalFilename: 'doc.pdf',
  mimeType: 'application/pdf',
  sizeBytes: 1,
  sha256: 'x',
  category: 'identity',
  expiresAt: null,
  status: 'no_expiry',
  daysUntilExpiry: null,
  createdAt: '2027-01-01T00:00:00Z',
  updatedAt: '2027-01-01T00:00:00Z',
  ...fields,
});

describe('documents format', () => {
  it('formats sizes in French units', () => {
    expect(formatFileSize(300)).toBe('1 Ko');
    expect(formatFileSize(850 * 1024)).toBe('850 Ko');
    expect(formatFileSize(2.4 * 1024 * 1024)).toBe('2,4 Mo');
  });

  it('formats dates', () => {
    const now = new Date('2027-06-01T12:00:00');
    expect(formatShortDate('2027-01-15T10:00:00', now)).toBe('15 janv.');
    expect(formatShortDate('2026-12-03', now)).toBe('3 déc. 2026');
    expect(formatLongDate('2027-01-15')).toBe('15 janvier 2027');
    expect(toISODate(new Date(2027, 0, 5))).toBe('2027-01-05');
    expect(defaultFileName('Scan', 'jpg', new Date(2027, 0, 5))).toBe('Scan_2027-01-05.jpg');
    expect(stripExtension('Passeport.HEIC')).toBe('Passeport');
    expect(stripExtension('rapport.final.pdf')).toBe('rapport.final');
  });

  it('describes every status with an icon and a text, not a colour alone', () => {
    expect(statusInfo('expired', -3)).toMatchObject({ icon: 'OctagonAlert', label: 'Expiré', hint: 'Expiré' });
    expect(statusInfo('expiring_soon', 12).hint).toBe('Expire dans 12 j');
    expect(statusInfo('expiring_soon', 1).hint).toBe('Expire demain');
    expect(statusInfo('expiring_soon', 0).hint).toBe("Expire aujourd'hui");
    expect(statusInfo('valid', 200)).toMatchObject({ icon: 'Check', label: 'Valide', hint: null });
    expect(statusInfo('no_expiry', null).label).toBe("Sans date d'expiration");
  });

  it('searches without accents nor case', () => {
    const d = doc({ displayName: 'Carte Européenne' });
    expect(matchesSearch(d, 'europeenne')).toBe(true);
    expect(matchesSearch(d, '  ')).toBe(true);
    expect(matchesSearch(d, 'visa')).toBe(false);
    expect(isPdf(d)).toBe(true);
    expect(isPdf(doc({ mimeType: 'image/png' }))).toBe(false);
  });

  it('groups by category, newest first, "Autre" only when used', () => {
    const documents = [
      doc({ id: 'old', displayName: 'Passeport', createdAt: '2027-01-01T00:00:00Z' }),
      doc({ id: 'new', displayName: 'Carte', createdAt: '2027-02-01T00:00:00Z' }),
      doc({ id: 'visa', displayName: 'Visa', category: 'visa_admin' }),
    ];

    const sections = groupByCategory(documents);
    expect(sections.map((s) => s.category)).toEqual(['identity', 'visa_admin', 'insurance', 'university']);
    expect(sections[0].documents.map((d) => d.id)).toEqual(['new', 'old']);

    expect(groupByCategory([...documents, doc({ id: 'o', category: 'other' })]).map((s) => s.category)).toContain(
      'other',
    );
    // While searching, only the sections with results.
    expect(groupByCategory(documents, 'visa').map((s) => s.category)).toEqual(['visa_admin']);
  });
});

describe('documentErrorMessage', () => {
  const httpError = (status: number) =>
    new AxiosError('x', 'ERR', undefined, undefined, {
      status,
      statusText: '',
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: { error: { message: 'Server message' } },
    });

  it('explains the known errors in French', () => {
    expect(documentErrorMessage(httpError(409))).toMatch(/espace de stockage est plein/);
    expect(documentErrorMessage(httpError(413))).toMatch(/trop volumineux/);
    expect(documentErrorMessage(httpError(415))).toMatch(/Format non pris en charge/);
    expect(documentErrorMessage(httpError(429))).toMatch(/Réessaie dans un moment/);
  });

  it('falls back on the API message', () => {
    expect(documentErrorMessage(httpError(400))).toBe('Server message');
  });
});
