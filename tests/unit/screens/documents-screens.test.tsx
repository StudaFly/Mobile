import React from 'react';
import { Alert, Modal } from 'react-native';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import DocumentScanner from 'react-native-document-scanner-plugin';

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
import { useMobilityStore } from '../../../src/features/mobility/store/mobility.store';
import { DocumentsScreen } from '../../../src/features/documents/screens/DocumentsScreen';
import { DocumentDetailScreen } from '../../../src/features/documents/screens/DocumentDetailScreen';
import { UploadDocumentScreen } from '../../../src/features/documents/screens/UploadDocumentScreen';
import { TaskDocuments } from '../../../src/features/documents/components/TaskDocuments';
import type { UserDocument } from '../../../src/features/documents/types/document.types';

/** Picks a source in the sheet, then ends its closing animation (iOS opens the source only then). */
async function chooseSource(label: string) {
  await act(async () => fireEvent.press(screen.getByLabelText(label)));
  await act(async () => {
    screen.UNSAFE_getAllByType(Modal).forEach((modal) => modal.props.onDismiss?.());
  });
}

const service = documentsService as unknown as Record<keyof typeof documentsService, jest.Mock>;

const doc = (fields: Partial<UserDocument> = {}): UserDocument => ({
  id: 'doc-1',
  mobilityId: 'mob-1',
  checklistTaskId: null,
  displayName: 'Passeport',
  originalFilename: 'passeport.pdf',
  mimeType: 'application/pdf',
  sizeBytes: 2.4 * 1024 * 1024,
  sha256: 'abc',
  category: 'identity',
  expiresAt: null,
  status: 'no_expiry',
  daysUntilExpiry: null,
  createdAt: '2027-01-15T10:00:00Z',
  updatedAt: '2027-01-15T10:00:00Z',
  ...fields,
});

const USAGE = { usedBytes: 5 * 1024 * 1024, quotaBytes: 250 * 1024 * 1024, maxFileBytes: 15 * 1024 * 1024, count: 2 };

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockRouteParams = {};
  useMobilityStore.setState({ activeMobilityId: 'mob-1' });
  service.usage.mockResolvedValue(USAGE);
  service.content.mockResolvedValue(new ArrayBuffer(8));
});

describe('DocumentsScreen', () => {
  it('asks to create a mobility first', async () => {
    useMobilityStore.setState({ activeMobilityId: null });
    renderWithQuery(<DocumentsScreen />);

    fireEvent.press(await screen.findByText('Créer ma mobilité'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('CreateMobility');
    expect(screen.queryByLabelText('Ajouter un document')).toBeNull();
  });

  it('lists the documents by category with their status', async () => {
    service.list.mockResolvedValue([
      doc(),
      doc({ id: 'doc-2', displayName: 'Visa étudiant', category: 'visa_admin', status: 'expiring_soon', daysUntilExpiry: 12, mimeType: 'image/jpeg' }),
    ]);
    renderWithQuery(<DocumentsScreen />);

    expect(await screen.findByText('Passeport')).toBeTruthy();
    expect(screen.getByText('Identité')).toBeTruthy();
    expect(screen.getByText('Assurance')).toBeTruthy();
    expect(screen.queryByText('Autre')).toBeNull();
    expect(screen.getAllByText('Aucun document · Appuie sur + pour ajouter')).toHaveLength(2);
    expect(screen.getByLabelText(/Visa étudiant, image, .*Expire dans 12 j\. Bientôt expiré/)).toBeTruthy();
    expect(await screen.findByText(/5,0 Mo utilisés sur 250,0 Mo/)).toBeTruthy();

    fireEvent.press(screen.getByLabelText(/^Passeport, PDF/));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('DocumentDetail', { documentId: 'doc-1' });
  });

  it('searches locally', async () => {
    service.list.mockResolvedValue([doc(), doc({ id: 'doc-2', displayName: 'Visa', category: 'visa_admin' })]);
    renderWithQuery(<DocumentsScreen />);
    await screen.findByText('Passeport');

    fireEvent.changeText(screen.getByPlaceholderText('Rechercher un document...'), 'visa');
    expect(screen.queryByText('Passeport')).toBeNull();
    expect(screen.getByText('Visa')).toBeTruthy();

    fireEvent.changeText(screen.getByPlaceholderText('Rechercher un document...'), 'zzz');
    expect(screen.getByText('Aucun résultat')).toBeTruthy();
  });

  it('shows an error with a retry', async () => {
    service.list.mockRejectedValueOnce(new Error('offline')).mockResolvedValue([]);
    renderWithQuery(<DocumentsScreen />);

    fireEvent.press(await screen.findByText('Réessayer'));
    await waitFor(() => expect(service.list).toHaveBeenCalledTimes(2));
  });

  it('adds a document from a file', async () => {
    service.list.mockResolvedValue([]);
    (DocumentPicker.getDocumentAsync as jest.Mock).mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: 'file:///cache/a.pdf', name: 'Attestation.pdf', mimeType: 'application/pdf', size: 9 }],
    });
    renderWithQuery(<DocumentsScreen />);

    fireEvent.press(screen.getByLabelText('Ajouter un document'));
    await chooseSource('Importer un fichier');

    expect(mockNavigation.navigate).toHaveBeenCalledWith('UploadDocument', {
      file: { uri: 'file:///cache/a.pdf', name: 'Attestation.pdf', mimeType: 'application/pdf', size: 1024 },
    });
  });

  it('explains a refused permission', async () => {
    service.list.mockResolvedValue([]);
    (ImagePicker.requestCameraPermissionsAsync as jest.Mock).mockResolvedValueOnce({ granted: false });
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    renderWithQuery(<DocumentsScreen />);

    fireEvent.press(screen.getByLabelText('Ajouter un document'));
    await chooseSource('Prendre une photo');

    expect(alert).toHaveBeenCalledWith('Accès refusé', expect.stringContaining('appareil photo'), expect.any(Array));
    expect(mockNavigation.navigate).not.toHaveBeenCalled();
  });

  it('opens the scanner only once the sheet is closed (iOS), and frees the + after a cancel', async () => {
    service.list.mockResolvedValue([]);
    const scan = DocumentScanner.scanDocument as jest.Mock;
    scan.mockClear();
    renderWithQuery(<DocumentsScreen />);

    fireEvent.press(screen.getByLabelText('Ajouter un document'));
    await act(async () => fireEvent.press(screen.getByLabelText('Scanner un document')));
    // Still closing: presenting now would be dismissed along with the sheet.
    expect(scan).not.toHaveBeenCalled();

    await act(async () => {
      screen.UNSAFE_getAllByType(Modal).forEach((modal) => modal.props.onDismiss?.());
    });
    expect(scan).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(screen.getByLabelText('Ajouter un document')).not.toBeDisabled(),
    );
    expect(mockNavigation.navigate).not.toHaveBeenCalled();
  });
});

describe('UploadDocumentScreen', () => {
  const file = { uri: 'file:///cache/scan.jpg', name: 'Scan_2027-01-15.jpg', mimeType: 'image/jpeg', size: 300_000 };

  it('uploads with the chosen details and completes the linked task', async () => {
    mockRouteParams = { file, category: 'identity', taskId: 'task-1', taskTitle: 'Scanner son passeport' };
    service.upload.mockImplementation((_m, _p, onProgress) => {
      onProgress(0.5);
      return Promise.resolve(doc({ id: 'new' }));
    });
    service.completeTask.mockResolvedValue(undefined);
    renderWithQuery(<UploadDocumentScreen />);

    expect(screen.getByDisplayValue('Scan_2027-01-15')).toBeTruthy();
    expect(screen.getByText('Lié à la tâche « Scanner son passeport »')).toBeTruthy();
    fireEvent.changeText(screen.getByDisplayValue('Scan_2027-01-15'), '  Passeport  ');
    fireEvent(screen.getByLabelText("Le document a une date d'expiration"), 'valueChange', true);

    await act(async () => fireEvent.press(screen.getByText('Enregistrer le document')));

    expect(service.upload).toHaveBeenCalledWith(
      'mob-1',
      expect.objectContaining({
        file,
        displayName: 'Passeport',
        category: 'identity',
        expiresAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        checklistTaskId: 'task-1',
      }),
      expect.any(Function),
    );
    expect(service.completeTask).toHaveBeenCalledWith('task-1');
    expect(mockNavigation.replace).toHaveBeenCalledWith('DocumentDetail', { documentId: 'new', justAdded: true });
  });

  it('can leave the task open and suggests an expiry date', async () => {
    mockRouteParams = { file, category: 'insurance', taskId: 'task-1' };
    service.upload.mockResolvedValue(doc({ id: 'new' }));
    renderWithQuery(<UploadDocumentScreen />);

    expect(screen.getByText(/Conseillé/)).toBeTruthy();
    fireEvent.press(screen.getByRole('checkbox'));
    await act(async () => fireEvent.press(screen.getByText('Enregistrer le document')));

    expect(service.upload).toHaveBeenCalledWith('mob-1', expect.objectContaining({ expiresAt: null }), expect.any(Function));
    expect(service.completeTask).not.toHaveBeenCalled();
  });

  it('refuses a file over the limit before sending it', async () => {
    mockRouteParams = { file: { ...file, size: 20 * 1024 * 1024 } };
    renderWithQuery(<UploadDocumentScreen />);

    expect(await screen.findByText(/la limite est de 15,0 Mo/)).toBeTruthy();
    fireEvent.press(screen.getByText('Enregistrer le document'));
    expect(service.upload).not.toHaveBeenCalled();
  });

  it('reports a failed upload', async () => {
    mockRouteParams = { file };
    service.upload.mockRejectedValue(new Error('boom'));
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    renderWithQuery(<UploadDocumentScreen />);

    await act(async () => fireEvent.press(screen.getByText('Enregistrer le document')));

    expect(alert).toHaveBeenCalledWith("Le document n'a pas été ajouté", 'boom');
    expect(mockNavigation.replace).not.toHaveBeenCalled();
  });
});

describe('DocumentDetailScreen', () => {
  it('shows the preview and the details, edits and deletes', async () => {
    mockRouteParams = { documentId: 'doc-1', justAdded: true };
    service.get.mockResolvedValue(
      doc({ status: 'expired', expiresAt: '2027-01-01', daysUntilExpiry: -3, checklistTaskId: 'task-1' }),
    );
    service.update.mockResolvedValue(doc({ displayName: 'Passeport 2' }));
    service.remove.mockResolvedValue(undefined);
    const alert = jest.spyOn(Alert, 'alert');
    renderWithQuery(<DocumentDetailScreen />);

    expect(await screen.findByText('Document ajouté et chiffré')).toBeTruthy();
    expect(screen.getByLabelText('Validité : Expiré · 1 janvier 2027')).toBeTruthy();
    expect(screen.getByText(/Pense à le renouveler/)).toBeTruthy();
    await waitFor(() => expect(service.content).toHaveBeenCalledWith('doc-1'));

    fireEvent.press(screen.getByText('Modifier'));
    fireEvent.changeText(screen.getByDisplayValue('Passeport'), 'Passeport 2');
    await act(async () => fireEvent.press(screen.getByText('Enregistrer')));
    expect(service.update).toHaveBeenCalledWith('doc-1', { displayName: 'Passeport 2' });

    fireEvent.press(screen.getByText('Supprimer'));
    const buttons = alert.mock.calls.at(-1)?.[2] ?? [];
    await act(async () => buttons.find((b) => b.text === 'Supprimer')?.onPress?.());
    expect(service.remove).toHaveBeenCalledWith('doc-1');
    expect(mockNavigation.goBack).toHaveBeenCalled();
  });

  it('handles a missing document', async () => {
    mockRouteParams = { documentId: 'gone' };
    service.get.mockRejectedValue(new Error('404'));
    renderWithQuery(<DocumentDetailScreen />);

    expect(await screen.findByText('Document introuvable')).toBeTruthy();
  });

  it('offers a retry when the content cannot be loaded', async () => {
    mockRouteParams = { documentId: 'doc-1' };
    service.get.mockResolvedValue(doc({ mimeType: 'image/png' }));
    service.content.mockRejectedValueOnce(new Error('503')).mockResolvedValue(new ArrayBuffer(8));
    renderWithQuery(<DocumentDetailScreen />);

    fireEvent.press(await screen.findByText('Réessayer'));
    await waitFor(() => expect(service.content).toHaveBeenCalledTimes(2));
  });
});

describe('TaskDocuments', () => {
  it('shows nothing for an ordinary task', () => {
    service.list.mockResolvedValue([]);
    renderWithQuery(<TaskDocuments task={{ id: 'task-9', title: 'Réserver' }} />);
    expect(screen.queryByText('Ajouter le document')).toBeNull();
  });

  it('lists the linked documents and adds one with the task prefilled', async () => {
    service.list.mockResolvedValue([doc({ checklistTaskId: 'task-1' })]);
    (DocumentPicker.getDocumentAsync as jest.Mock).mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: 'file:///a.pdf', name: 'a.pdf', mimeType: 'application/pdf' }],
    });
    renderWithQuery(
      <TaskDocuments task={{ id: 'task-1', title: 'Scanner son passeport', documentCategory: 'identity' }} />,
    );

    fireEvent.press(await screen.findByLabelText('Ouvrir le document Passeport'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('DocumentDetail', { documentId: 'doc-1' });

    fireEvent.press(screen.getByText('Ajouter un autre document'));
    await chooseSource('Importer un fichier');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('UploadDocument', expect.objectContaining({
      category: 'identity',
      taskId: 'task-1',
      taskTitle: 'Scanner son passeport',
    }));
  });
});
