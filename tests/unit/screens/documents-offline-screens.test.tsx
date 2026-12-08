import React from 'react';
import { Alert, AppState } from 'react-native';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as LocalAuthentication from 'expo-local-authentication';

const mockNavigation = { navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), canGoBack: () => true };
let mockRouteParams: Record<string, unknown> = {};
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => mockNavigation,
  useRoute: () => ({ params: mockRouteParams }),
}));

jest.mock('../../../src/features/documents/services/documents.service', () => ({
  documentsService: {
    list: jest.fn(),
    get: jest.fn(),
    usage: jest.fn(),
    upload: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    content: jest.fn(),
    completeTask: jest.fn(),
  },
}));

import { documentsService } from '../../../src/features/documents/services/documents.service';
import { offlineStore } from '../../../src/features/documents/services/offlineStore';
import { useDocumentsLock, RELOCK_AFTER_MS } from '../../../src/features/documents/store/documentsLock.store';
import { useMobilityStore } from '../../../src/features/mobility/store/mobility.store';
import { useAuthStore } from '../../../src/features/auth/store/auth.store';
import { clearLocalSession } from '../../../src/features/auth/session';
import { setupDocumentsSecurity } from '../../../src/features/documents/setup';
import { secureCache } from '../../../src/core/storage/secureCache';
import { __network } from '../../../src/core/network/network';
import { DocumentsScreen } from '../../../src/features/documents/screens/DocumentsScreen';
import { DocumentDetailScreen } from '../../../src/features/documents/screens/DocumentDetailScreen';
import { UploadDocumentScreen } from '../../../src/features/documents/screens/UploadDocumentScreen';
import type { AuthUser } from '../../../src/features/auth/types/auth.types';
import type { UserDocument } from '../../../src/features/documents/types/document.types';

const appStateListeners = new Set<(status: string) => void>();
const appStateListener = (status: string) => appStateListeners.forEach((listener) => listener(status));
jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
  const handler = listener as (status: string) => void;
  appStateListeners.add(handler);
  return { remove: () => appStateListeners.delete(handler) } as unknown as ReturnType<typeof AppState.addEventListener>;
});

const service = documentsService as unknown as Record<keyof typeof documentsService, jest.Mock>;
const auth = LocalAuthentication as unknown as Record<
  'getEnrolledLevelAsync' | 'supportedAuthenticationTypesAsync' | 'authenticateAsync',
  jest.Mock
>;

const CONTENT = Uint8Array.from('%PDF passeport', (c) => c.charCodeAt(0));
const SHA = jest.requireActual('crypto').createHash('sha256').update(CONTENT).digest('hex');

const doc = (fields: Partial<UserDocument> = {}): UserDocument => ({
  id: 'doc-1',
  mobilityId: 'mob-1',
  checklistTaskId: null,
  displayName: 'Passeport',
  originalFilename: 'passeport.pdf',
  mimeType: 'application/pdf',
  sizeBytes: CONTENT.length,
  sha256: SHA,
  category: 'identity',
  expiresAt: null,
  status: 'no_expiry',
  daysUntilExpiry: null,
  createdAt: '2027-01-15T10:00:00Z',
  updatedAt: '2027-01-15T10:00:00Z',
  ...fields,
});

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockRouteParams = {};
  secureCache.clearAll();
  offlineStore.__reset();
  useAuthStore.getState().setUser({ id: 'u1', accountType: 'student', role: 'student' } as AuthUser, 'token');
  useMobilityStore.setState({ activeMobilityId: 'mob-1' });
  useDocumentsLock.setState({ enabled: true, unlocked: false, capability: null });
  service.usage.mockResolvedValue({ usedBytes: 0, quotaBytes: 1, maxFileBytes: 15 * 1024 * 1024, count: 0 });
  service.content.mockResolvedValue(CONTENT.buffer.slice(0));
});

afterEach(() => act(() => __network.setOnline(true)));

describe('documents lock', () => {
  it('asks for Face ID before showing anything, then opens', async () => {
    auth.getEnrolledLevelAsync.mockResolvedValue(3);
    auth.supportedAuthenticationTypesAsync.mockResolvedValue([2]);
    auth.authenticateAsync.mockResolvedValueOnce({ success: false, error: 'user_cancel' });
    service.list.mockResolvedValue([doc()]);
    renderWithQuery(<DocumentsScreen />);

    expect(await screen.findByText('Tes documents sont verrouillés')).toBeTruthy();
    expect(screen.queryByText('Passeport')).toBeNull();
    expect(auth.authenticateAsync).toHaveBeenCalledTimes(1); // prompted on its own

    await act(async () => fireEvent.press(screen.getByText(/^Déverrouiller avec (Face ID|la reconnaissance faciale)$/)));
    expect(await screen.findByText('Passeport')).toBeTruthy();
  });

  it('locks again after a while in the background', async () => {
    auth.getEnrolledLevelAsync.mockResolvedValue(1);
    service.list.mockResolvedValue([]);
    renderWithQuery(<DocumentsScreen />);
    await screen.findByText('Identité');

    const listener = appStateListener;
    const now = jest.spyOn(Date, 'now').mockReturnValue(0);
    act(() => listener('background'));
    now.mockReturnValue(RELOCK_AFTER_MS + 1);
    auth.authenticateAsync.mockResolvedValueOnce({ success: false, error: 'user_cancel' });
    await act(async () => listener('active'));
    now.mockRestore();

    expect(await screen.findByText('Déverrouiller avec ton code')).toBeTruthy();
  });

  it('needs the biometry to be turned off, and can be', async () => {
    auth.getEnrolledLevelAsync.mockResolvedValue(3);
    service.list.mockResolvedValue([]);
    renderWithQuery(<DocumentsScreen />);
    await screen.findByText('Identité');

    fireEvent.press(screen.getByLabelText('Sécurité des documents'));
    auth.authenticateAsync.mockResolvedValueOnce({ success: false, error: 'user_cancel' });
    await act(async () => fireEvent(screen.getByLabelText('Verrouiller mes documents'), 'valueChange', false));
    expect(useDocumentsLock.getState().enabled).toBe(true);

    await act(async () => fireEvent(screen.getByLabelText('Verrouiller mes documents'), 'valueChange', false));
    expect(useDocumentsLock.getState().enabled).toBe(false);
  });
});

describe('offline', () => {
  beforeEach(() => auth.getEnrolledLevelAsync.mockResolvedValue(0));

  it('shows the copies kept on the phone and blocks adding', async () => {
    await offlineStore.save(doc());
    act(() => __network.setOnline(false));
    service.list.mockReturnValue(new Promise(() => undefined));
    renderWithQuery(<DocumentsScreen />);

    expect(await screen.findByText('Hors connexion · ton document hors-ligne reste accessible.')).toBeTruthy();
    expect(screen.getByLabelText(/Passeport, PDF.*Disponible hors-ligne/)).toBeTruthy();
    expect(screen.getByLabelText('Ajouter un document (connexion requise)')).toBeDisabled();
  });

  it('shows the copies when the server is down', async () => {
    await offlineStore.save(doc());
    service.list.mockRejectedValue(new Error('503'));
    renderWithQuery(<DocumentsScreen />);

    expect(await screen.findByText('StudaFly est injoignable · ton document hors-ligne reste accessible.')).toBeTruthy();
  });

  it('dims what is not on the phone', async () => {
    service.list.mockResolvedValue([doc({ id: 'doc-2', displayName: 'Visa', category: 'visa_admin' })]);
    renderWithQuery(<DocumentsScreen />);
    await screen.findByText('Visa');

    act(() => __network.setOnline(false));
    expect(screen.getByLabelText(/Visa, PDF.*Non disponible hors-ligne/)).toBeTruthy();
  });

  it('opens an offline copy without network, edit and delete disabled', async () => {
    await offlineStore.save(doc());
    service.content.mockClear();
    act(() => __network.setOnline(false));
    service.get.mockReturnValue(new Promise(() => undefined));
    mockRouteParams = { documentId: 'doc-1' };
    renderWithQuery(<DocumentDetailScreen />);

    expect(await screen.findByText('Passeport')).toBeTruthy();
    expect(screen.getByText('Connexion requise pour modifier ou supprimer.')).toBeTruthy();
    expect(service.content).not.toHaveBeenCalled(); // read from the encrypted copy
  });

  it('makes a document available offline and removes it', async () => {
    mockRouteParams = { documentId: 'doc-1' };
    service.get.mockResolvedValue(doc());
    renderWithQuery(<DocumentDetailScreen />);
    const toggle = await screen.findByLabelText('Disponible hors-ligne');

    await act(async () => fireEvent(toggle, 'valueChange', true));
    await waitFor(() => expect(offlineStore.has('doc-1')).toBe(true));

    await act(async () => fireEvent(screen.getByLabelText('Disponible hors-ligne'), 'valueChange', false));
    expect(offlineStore.has('doc-1')).toBe(false);
  });

  it('explains a failed offline save', async () => {
    mockRouteParams = { documentId: 'doc-1' };
    service.get.mockResolvedValue(doc({ sha256: 'mismatch' }));
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    renderWithQuery(<DocumentDetailScreen />);

    await act(async () => fireEvent(await screen.findByLabelText('Disponible hors-ligne'), 'valueChange', true));

    await waitFor(() =>
      expect(alert).toHaveBeenCalledWith("Le document n'a pas été enregistré sur ce téléphone", expect.any(String)),
    );
  });

  it('keeps a new passport offline by default, not a university paper', async () => {
    const file = { uri: 'file:///cache/a.pdf', name: 'a.pdf', mimeType: 'application/pdf', size: 10 };
    mockRouteParams = { file, category: 'identity' };
    service.upload.mockResolvedValue(doc({ id: 'new' }));
    renderWithQuery(<UploadDocumentScreen />);

    fireEvent.press(screen.getByLabelText('🎓 Université'.slice(3)));
    expect(screen.getByLabelText('Disponible hors-ligne').props.value).toBe(false);
    fireEvent.press(screen.getByLabelText('Identité'));
    expect(screen.getByLabelText('Disponible hors-ligne').props.value).toBe(true);

    await act(async () => fireEvent.press(screen.getByText('Enregistrer le document')));
    await waitFor(() => expect(offlineStore.has('new')).toBe(true));
  });

  it('cannot send a document without network', () => {
    act(() => __network.setOnline(false));
    mockRouteParams = { file: { uri: 'file:///a.pdf', name: 'a.pdf', mimeType: 'application/pdf', size: 10 } };
    renderWithQuery(<UploadDocumentScreen />);

    expect(screen.getByText('Hors connexion : reconnecte-toi pour enregistrer ce document.')).toBeTruthy();
    fireEvent.press(screen.getByText('Enregistrer le document'));
    expect(service.upload).not.toHaveBeenCalled();
  });

  it('wipes the copies and locks again when the session ends', async () => {
    setupDocumentsSecurity();
    await offlineStore.save(doc());
    useDocumentsLock.setState({ unlocked: true });

    clearLocalSession();

    expect(offlineStore.getEntries()).toEqual({});
    expect(useDocumentsLock.getState().unlocked).toBe(false);
  });
});
