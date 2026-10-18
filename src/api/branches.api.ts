// Owner subset of veterinary-clinic-web/src/api/branches.api.ts.
import { apiClient } from './client';
import { Branch } from '@/types/models';

export const branchesApi = {
  list: () => apiClient.get<Branch[]>('/branches').then((r) => r.data),
  getOne: (id: string) => apiClient.get<Branch>(`/branches/${id}`).then((r) => r.data),
};
