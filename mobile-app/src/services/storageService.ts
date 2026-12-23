import * as FileSystem from 'expo-file-system';
import { AppConfig } from '../constants/config';
import { AppResult, fail, ok } from '../types/result';
import { generateUuid } from '../utils/validators';
import { supabase } from './supabase';

function extensionOf(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  if (dot < 0 || dot === fileName.length - 1) return '';
  return fileName.slice(dot + 1).toLowerCase();
}

function guessMimeType(ext: string, isVideo = false): string {
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'pdf') return 'application/pdf';
  if (ext === 'mov') return 'video/quicktime';
  if (ext === 'mp4' || isVideo) return 'video/mp4';
  return 'image/jpeg';
}

async function uriToUint8Array(uri: string): Promise<Uint8Array> {
  const base64 = await FileSystem.readAsStringAsync(uri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

export const StorageService = {
  async uploadRescueMedia(params: {
    uri: string;
    fileName: string;
    folder: string;
    isVideo?: boolean;
  }): Promise<AppResult<string>> {
    const ext = extensionOf(params.fileName || (params.isVideo ? 'video.mp4' : 'photo.jpg'));
    const allowed: readonly string[] = params.isVideo
      ? AppConfig.allowedVideoExtensions
      : AppConfig.allowedImageExtensions;
    const maxSize = params.isVideo
      ? AppConfig.maxVideoSizeBytes
      : AppConfig.maxImageSizeBytes;

    if (!allowed.includes(ext)) {
      return fail(`Unsupported file type (.${ext}). Allowed: ${allowed.join(', ')}.`);
    }

    try {
      const bytes = await uriToUint8Array(params.uri);
      if (bytes.byteLength > maxSize) {
        const maxMb = Math.round(maxSize / (1024 * 1024));
        return fail(`File exceeds the ${maxMb}MB size limit.`);
      }

      const path = `${params.folder}/${generateUuid()}.${ext}`;
      const { error } = await supabase.storage
        .from(AppConfig.rescueMediaBucket)
        .upload(path, bytes, {
          contentType: guessMimeType(ext, params.isVideo),
          upsert: false,
        });

      if (error) return fail(`Upload failed: ${error.message}`);
      const { data } = supabase.storage.from(AppConfig.rescueMediaBucket).getPublicUrl(path);
      return ok(data.publicUrl);
    } catch (e) {
      return fail(`Upload failed: ${String(e)}`);
    }
  },

  async uploadAnimalPhoto(params: {
    uri: string;
    fileName: string;
    animalId: string;
  }): Promise<AppResult<string>> {
    const ext = extensionOf(params.fileName || 'photo.jpg');
    if (!(AppConfig.allowedImageExtensions as readonly string[]).includes(ext)) {
      return fail(`Unsupported image type (.${ext}).`);
    }

    try {
      const bytes = await uriToUint8Array(params.uri);
      if (bytes.byteLength > AppConfig.maxImageSizeBytes) {
        return fail('Image exceeds the 10MB limit.');
      }

      const path = `${params.animalId}/${generateUuid()}.${ext}`;
      const { error } = await supabase.storage
        .from(AppConfig.animalPhotosBucket)
        .upload(path, bytes, { contentType: guessMimeType(ext), upsert: false });

      if (error) return fail(`Image upload failed: ${error.message}`);
      const { data } = supabase.storage.from(AppConfig.animalPhotosBucket).getPublicUrl(path);
      return ok(data.publicUrl);
    } catch (e) {
      return fail(`Image upload failed: ${String(e)}`);
    }
  },

  async uploadAvatar(params: {
    uri: string;
    fileName: string;
    userId: string;
  }): Promise<AppResult<string>> {
    const ext = extensionOf(params.fileName || 'avatar.jpg');
    if (!(AppConfig.allowedImageExtensions as readonly string[]).includes(ext)) {
      return fail(`Unsupported image type (.${ext}).`);
    }

    try {
      const bytes = await uriToUint8Array(params.uri);
      if (bytes.byteLength > AppConfig.maxAvatarSizeBytes) {
        return fail('Avatar image exceeds the 5MB limit.');
      }

      const path = `${params.userId}/avatar_${generateUuid()}.${ext}`;
      const { error } = await supabase.storage
        .from(AppConfig.avatarsBucket)
        .upload(path, bytes, { contentType: guessMimeType(ext), upsert: true });

      if (error) return fail(`Avatar upload failed: ${error.message}`);
      const { data } = supabase.storage.from(AppConfig.avatarsBucket).getPublicUrl(path);
      return ok(data.publicUrl);
    } catch (e) {
      return fail(`Avatar upload failed: ${String(e)}`);
    }
  },

  async uploadMedicalDocument(params: {
    uri: string;
    fileName: string;
    animalId: string;
  }): Promise<AppResult<string>> {
    const ext = extensionOf(params.fileName || 'doc.pdf');
    if (!(AppConfig.allowedDocExtensions as readonly string[]).includes(ext)) {
      return fail(`Unsupported document type (.${ext}).`);
    }

    try {
      const bytes = await uriToUint8Array(params.uri);
      if (bytes.byteLength > AppConfig.maxDocumentSizeBytes) {
        return fail('Document exceeds the 15MB limit.');
      }

      const path = `${params.animalId}/${generateUuid()}.${ext}`;
      const { error } = await supabase.storage
        .from(AppConfig.medicalDocsBucket)
        .upload(path, bytes, { contentType: guessMimeType(ext), upsert: false });

      if (error) return fail(`Document upload failed: ${error.message}`);
      return ok(path);
    } catch (e) {
      return fail(`Document upload failed: ${String(e)}`);
    }
  },

  async createMedicalDocSignedUrl(path: string, expiresInSeconds = 3600): Promise<AppResult<string>> {
    try {
      const { data, error } = await supabase.storage
        .from(AppConfig.medicalDocsBucket)
        .createSignedUrl(path, expiresInSeconds);
      if (error || !data?.signedUrl) {
        return fail(`Could not access medical document: ${error?.message ?? 'Unknown error'}`);
      }
      return ok(data.signedUrl);
    } catch (e) {
      return fail(`Could not access medical document: ${String(e)}`);
    }
  },
};
