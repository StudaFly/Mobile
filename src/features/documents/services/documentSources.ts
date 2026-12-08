import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import DocumentScanner, { ResponseType, ScanDocumentResponseStatus } from 'react-native-document-scanner-plugin';
import type { PickedFile, UploadSource } from '../types/document.types';
import { defaultFileName } from '../utils/format';

/** Quality of the JPEG made from a photo: readable text, a few hundred KB. */
const JPEG_QUALITY = 0.85;

export class PermissionDeniedError extends Error {
  constructor(readonly source: UploadSource) {
    super(`Permission denied: ${source}`);
    this.name = 'PermissionDeniedError';
  }
}

const DIRECT_TYPES: Record<string, PickedFile['mimeType']> = {
  'application/pdf': 'application/pdf',
  'image/jpeg': 'image/jpeg',
  'image/jpg': 'image/jpeg',
  'image/png': 'image/png',
};

function extensionOf(name: string): string {
  return name.split('.').pop()?.toLowerCase() ?? '';
}

function guessMimeType(name: string, mimeType?: string | null): string {
  if (mimeType) return mimeType.toLowerCase();
  const ext = extensionOf(name);
  if (ext === 'pdf') return 'application/pdf';
  if (ext === 'png') return 'image/png';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'heic' || ext === 'heif') return 'image/heic';
  return 'application/octet-stream';
}

/** Re-encodes any other image (HEIC from an iPhone…) as JPEG: the API accepts PDF, JPEG, PNG. */
async function toJpeg(uri: string, name: string): Promise<PickedFile> {
  const rendered = await ImageManipulator.manipulate(uri).renderAsync();
  const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: JPEG_QUALITY });
  return { uri: saved.uri, name: `${name.replace(/\.[^.]+$/, '')}.jpg`, mimeType: 'image/jpeg' };
}

/** A file from any source, in a format the API accepts. Unknown types are refused here
 * (the server checks the real content anyway). */
export async function normalizeFile(
  uri: string,
  name: string,
  mimeType?: string | null,
  size?: number | null,
): Promise<PickedFile> {
  const type = guessMimeType(name, mimeType);
  const direct = DIRECT_TYPES[type];
  if (direct) return { uri, name, mimeType: direct, size: size ?? undefined };
  if (type.startsWith('image/')) return toJpeg(uri, name);
  throw new UnsupportedFormatError();
}

export class UnsupportedFormatError extends Error {
  constructor() {
    super('Unsupported format');
    this.name = 'UnsupportedFormatError';
  }
}

async function fromCamera(): Promise<PickedFile | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) throw new PermissionDeniedError('camera');
  // exif: false — the location of the photo is never needed (the server strips it anyway).
  const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1, exif: false });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  // Always re-encoded: smaller and no HEIC surprise.
  return toJpeg(asset.uri, defaultFileName('Photo', 'jpg'));
}

async function fromScanner(): Promise<PickedFile | null> {
  const result = await DocumentScanner.scanDocument({
    croppedImageQuality: 90,
    maxNumDocuments: 1,
    responseType: ResponseType.ImageFilePath,
  });
  const image = result.status === ScanDocumentResponseStatus.Cancel ? undefined : result.scannedImages?.[0];
  if (!image) return null;
  const uri = image.startsWith('file://') ? image : `file://${image}`;
  return toJpeg(uri, defaultFileName('Scan', 'jpg'));
}

async function fromGallery(): Promise<PickedFile | null> {
  // No permission prompt needed: the system photo picker only shares what is chosen.
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 1,
    exif: false,
    preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
  });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  return normalizeFile(
    asset.uri,
    asset.fileName ?? defaultFileName('Image', extensionOf(asset.uri) || 'jpg'),
    asset.mimeType,
    asset.fileSize,
  );
}

async function fromFiles(): Promise<PickedFile | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/pdf', 'image/jpeg', 'image/png', 'image/heic', 'image/heif'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  return normalizeFile(asset.uri, asset.name, asset.mimeType, asset.size);
}

function open(source: UploadSource): Promise<PickedFile | null> {
  switch (source) {
    case 'camera':
      return fromCamera();
    case 'scanner':
      return fromScanner();
    case 'gallery':
      return fromGallery();
    default:
      return fromFiles();
  }
}

/** Opens the chosen source; null when the student cancels. The size is always known (the
 * re-encoded JPEG differs from the original) so a too large file is refused before upload. */
export async function pickDocument(source: UploadSource): Promise<PickedFile | null> {
  const picked = await open(source);
  if (!picked) return null;
  return { ...picked, size: new File(picked.uri).size ?? picked.size };
}
