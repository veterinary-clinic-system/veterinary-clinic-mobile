// Mirrors veterinary-clinic-web/src/api/files.api.ts. React Native has no File
// object: FormData takes { uri, name, type } from expo-image-picker instead.
import { apiClient } from './client';

export type FileCategory = 'pet-avatars' | 'user-avatars' | 'symptom-photos' | 'symptom-videos' | 'chat-images';

export interface LocalFile {
  uri: string;
  name: string;
  type: string;
}

export const filesApi = {
  upload: async (category: FileCategory, file: LocalFile): Promise<{ url: string; path: string }> => {
    const form = new FormData();
    form.append('file', file as unknown as Blob);
    const response = await apiClient.post('/files/upload', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      params: { category },
    });
    return response.data;
  },
};
