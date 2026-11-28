// Mirrors veterinary-clinic-web/src/api/files.api.ts. React Native has no File
// object: FormData takes { uri, name, type } from expo-image-picker instead.
import { apiClient } from './client';
import { tokenStore } from './token-store';

export type FileCategory = 'pet-avatars' | 'user-avatars' | 'symptom-photos' | 'symptom-videos' | 'chat-images';

export type PublicFileCategory = 'symptom-photos' | 'symptom-videos';

export const PUBLIC_FILE_CATEGORIES: ReadonlySet<FileCategory> = new Set<PublicFileCategory>([
  'symptom-photos',
  'symptom-videos',
]);

export function isPublicFileCategory(category: FileCategory): category is PublicFileCategory {
  return PUBLIC_FILE_CATEGORIES.has(category);
}

export interface LocalFile {
  uri: string;
  name: string;
  type: string;
}

async function postUpload(
  endpoint: '/files/upload' | '/files/upload/public',
  category: FileCategory,
  file: LocalFile,
): Promise<{ url: string; path: string }> {
  const form = new FormData();
  form.append('file', file as unknown as Blob);
  const response = await apiClient.post(endpoint, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    params: { category },
  });
  return response.data;
}

export const filesApi = {
  uploadPublic: async (category: PublicFileCategory, file: LocalFile): Promise<{ url: string; path: string }> =>
    postUpload('/files/upload/public', category, file),

  upload: async (category: FileCategory, file: LocalFile): Promise<{ url: string; path: string }> => {
    const hasAccessToken = Boolean(tokenStore.getAccessToken());
    if (!hasAccessToken && isPublicFileCategory(category)) {
      return filesApi.uploadPublic(category, file);
    }
    return postUpload('/files/upload', category, file);
  },
};
