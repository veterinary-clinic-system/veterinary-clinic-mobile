// Owner subset of veterinary-clinic-web/src/api/catalog.api.ts.
import { apiClient } from './client';
import { PaginatedResult, Service } from '@/types/models';

export const catalogApi = {
  services: (params: { page?: number; limit?: number } = {}) =>
    apiClient.get<PaginatedResult<Service>>('/catalog/services', { params }).then((r) => r.data),
};
