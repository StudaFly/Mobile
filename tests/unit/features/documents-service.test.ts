jest.mock('../../../src/core/api/client', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));

import apiClient from '../../../src/core/api/client';
import { ENDPOINTS } from '../../../src/core/api/endpoints';
import { documentsService } from '../../../src/features/documents/services/documents.service';
import type { UserDocument } from '../../../src/features/documents/types/document.types';

const api = apiClient as unknown as Record<'get' | 'post' | 'patch' | 'delete', jest.Mock>;

/** React Native's FormData (file descriptors) is not Node's: a recording stand-in. */
class RecordingFormData {
  parts: [string, unknown][] = [];
  append(name: string, value: unknown) {
    this.parts.push([name, value]);
  }
}
const realFormData = globalThis.FormData;
beforeAll(() => {
  (globalThis as unknown as { FormData: unknown }).FormData = RecordingFormData;
});
afterAll(() => {
  globalThis.FormData = realFormData;
});
const partsOf = (form: unknown) => (form as RecordingFormData).parts;

const doc = (id: string): UserDocument => ({
  id,
  mobilityId: 'mob-1',
  checklistTaskId: null,
  displayName: `Doc ${id}`,
  originalFilename: 'scan.pdf',
  mimeType: 'application/pdf',
  sizeBytes: 1000,
  sha256: 'abc',
  category: 'identity',
  expiresAt: null,
  status: 'no_expiry',
  daysUntilExpiry: null,
  createdAt: '2027-01-01T10:00:00Z',
  updatedAt: '2027-01-01T10:00:00Z',
});

describe('documentsService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('lists every page of the mobility', async () => {
    api.get
      .mockResolvedValueOnce({ data: { data: [doc('1'), doc('2')], total: 3, page: 1, perPage: 2 } })
      .mockResolvedValueOnce({ data: { data: [doc('3')], total: 3, page: 2, perPage: 2 } });

    const documents = await documentsService.list('mob-1');

    expect(documents.map((d) => d.id)).toEqual(['1', '2', '3']);
    expect(api.get).toHaveBeenNthCalledWith(1, ENDPOINTS.MOBILITY_DOCUMENTS('mob-1'), {
      params: { page: 1, perPage: 200 },
    });
    expect(api.get).toHaveBeenNthCalledWith(2, ENDPOINTS.MOBILITY_DOCUMENTS('mob-1'), {
      params: { page: 2, perPage: 200 },
    });
  });

  it('stops on an empty page', async () => {
    api.get.mockResolvedValueOnce({ data: { data: [], total: 5, page: 1, perPage: 200 } });
    expect(await documentsService.list('mob-1')).toEqual([]);
  });

  it('gets a document and the usage', async () => {
    api.get.mockResolvedValueOnce({ data: { data: doc('1') } });
    api.get.mockResolvedValueOnce({ data: { data: { usedBytes: 1, quotaBytes: 2, maxFileBytes: 3, count: 1 } } });

    expect((await documentsService.get('1')).id).toBe('1');
    expect((await documentsService.usage()).quotaBytes).toBe(2);
    expect(api.get).toHaveBeenCalledWith(ENDPOINTS.DOCUMENT_BY_ID('1'));
    expect(api.get).toHaveBeenCalledWith(ENDPOINTS.DOCUMENTS_USAGE);
  });

  it('uploads a multipart form and reports the progress', async () => {
    api.post.mockImplementation((_url, _form, config) => {
      config.onUploadProgress({ loaded: 50, total: 100 });
      config.onUploadProgress({ loaded: 10 }); // no total: ignored
      return Promise.resolve({ data: { data: doc('new') } });
    });
    const onProgress = jest.fn();

    const result = await documentsService.upload(
      'mob-1',
      {
        file: { uri: 'file:///scan.jpg', name: 'scan.jpg', mimeType: 'image/jpeg' },
        category: 'identity',
        displayName: 'Passeport',
        expiresAt: '2030-01-01',
        checklistTaskId: 'task-1',
      },
      onProgress,
    );

    expect(result.id).toBe('new');
    const [url, form, config] = api.post.mock.calls[0];
    expect(url).toBe(ENDPOINTS.MOBILITY_DOCUMENTS('mob-1'));
    expect(config.headers['Content-Type']).toBe('multipart/form-data');
    expect(partsOf(form)).toEqual([
      ['file', { uri: 'file:///scan.jpg', name: 'scan.jpg', type: 'image/jpeg' }],
      ['category', 'identity'],
      ['displayName', 'Passeport'],
      ['expiresAt', '2030-01-01'],
      ['checklistTaskId', 'task-1'],
    ]);
    expect(onProgress).toHaveBeenCalledTimes(1);
    expect(onProgress).toHaveBeenCalledWith(0.5);
  });

  it('omits the optional fields', async () => {
    api.post.mockResolvedValue({ data: { data: doc('new') } });

    await documentsService.upload('mob-1', {
      file: { uri: 'file:///a.pdf', name: 'a.pdf', mimeType: 'application/pdf' },
      category: 'other',
      displayName: 'A',
      expiresAt: null,
    });

    expect(partsOf(api.post.mock.calls[0][1]).map(([name]) => name)).toEqual(['file', 'category', 'displayName']);
  });

  it('updates, deletes, reads the content and completes a task', async () => {
    api.patch.mockResolvedValue({ data: { data: doc('1') } });
    api.delete.mockResolvedValue({});
    const buffer = new ArrayBuffer(4);
    api.get.mockResolvedValue({ data: buffer });

    await documentsService.update('1', { displayName: 'B' });
    await documentsService.remove('1');
    expect(await documentsService.content('1')).toBe(buffer);
    await documentsService.completeTask('task-1');

    expect(api.patch).toHaveBeenCalledWith(ENDPOINTS.DOCUMENT_BY_ID('1'), { displayName: 'B' });
    expect(api.delete).toHaveBeenCalledWith(ENDPOINTS.DOCUMENT_BY_ID('1'));
    expect(api.get).toHaveBeenCalledWith(ENDPOINTS.DOCUMENT_CONTENT('1'), expect.objectContaining({ responseType: 'arraybuffer' }));
    expect(api.patch).toHaveBeenCalledWith(ENDPOINTS.TASK_BY_ID('task-1'), { isCompleted: true });
  });
});
