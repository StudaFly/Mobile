import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import DocumentScanner from 'react-native-document-scanner-plugin';
import {
  PermissionDeniedError,
  UnsupportedFormatError,
  normalizeFile,
  pickDocument,
} from '../../../src/features/documents/services/documentSources';

const camera = ImagePicker.launchCameraAsync as jest.Mock;
const gallery = ImagePicker.launchImageLibraryAsync as jest.Mock;
const cameraPermission = ImagePicker.requestCameraPermissionsAsync as jest.Mock;
const files = DocumentPicker.getDocumentAsync as jest.Mock;
const scan = DocumentScanner.scanDocument as jest.Mock;

describe('normalizeFile', () => {
  it('keeps PDF, JPEG and PNG as they are', async () => {
    expect(await normalizeFile('file:///a.pdf', 'a.pdf', 'application/pdf', 10)).toEqual({
      uri: 'file:///a.pdf',
      name: 'a.pdf',
      mimeType: 'application/pdf',
      size: 10,
    });
    expect((await normalizeFile('file:///b', 'b.jpg', null)).mimeType).toBe('image/jpeg');
    expect((await normalizeFile('file:///c', 'c.png')).mimeType).toBe('image/png');
  });

  it('converts any other image (HEIC) to JPEG', async () => {
    const file = await normalizeFile('file:///IMG_1.HEIC', 'IMG_1.HEIC');
    expect(file).toEqual({ uri: 'file:///IMG_1.HEIC.converted.jpg', name: 'IMG_1.jpg', mimeType: 'image/jpeg' });
  });

  it('refuses other formats', async () => {
    await expect(normalizeFile('file:///a.docx', 'a.docx')).rejects.toBeInstanceOf(UnsupportedFormatError);
  });
});

describe('pickDocument', () => {
  beforeEach(() => jest.clearAllMocks());

  it('returns null when the student cancels', async () => {
    for (const source of ['camera', 'scanner', 'gallery', 'files'] as const) {
      expect(await pickDocument(source)).toBeNull();
    }
  });

  it('takes a photo as JPEG, with its size', async () => {
    camera.mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///photo.heic' }] });

    const file = await pickDocument('camera');

    expect(camera).toHaveBeenCalledWith(expect.objectContaining({ exif: false }));
    expect(file).toMatchObject({ mimeType: 'image/jpeg', size: 1024 });
    expect(file?.name).toMatch(/^Photo_\d{4}-\d{2}-\d{2}\.jpg$/);
  });

  it('reports a refused camera permission', async () => {
    cameraPermission.mockResolvedValueOnce({ granted: false });
    await expect(pickDocument('camera')).rejects.toBeInstanceOf(PermissionDeniedError);
  });

  it('scans the first page', async () => {
    scan.mockResolvedValueOnce({ status: 'success', scannedImages: ['/tmp/scan.jpg'] });

    const file = await pickDocument('scanner');

    expect(file?.uri).toBe('file:///tmp/scan.jpg.converted.jpg');
    expect(file?.name).toMatch(/^Scan_/);
  });

  it('picks from the gallery and the files', async () => {
    gallery.mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: 'file:///x.png', fileName: 'x.png', mimeType: 'image/png', fileSize: 5 }],
    });
    files.mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: 'file:///cache/a.pdf', name: 'Attestation.pdf', mimeType: 'application/pdf', size: 9 }],
    });

    expect(await pickDocument('gallery')).toMatchObject({ name: 'x.png', mimeType: 'image/png' });
    expect(await pickDocument('files')).toMatchObject({ name: 'Attestation.pdf', mimeType: 'application/pdf' });
    expect(files).toHaveBeenCalledWith(expect.objectContaining({ copyToCacheDirectory: true }));
  });
});
