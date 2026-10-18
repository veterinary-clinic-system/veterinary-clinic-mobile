// Owner subset of veterinary-clinic-web/src/api/doctors.api.ts.
import { apiClient } from './client';
import { StaffUser } from '@/types/models';

export interface DoctorPublic {
  id: string;
  fullName: string;
  avatarUrl: string;
  yearOfStart: number | null;
  specialization: string[];
  branch: { id: string; branchName: string };
}

export const doctorsApi = {
  listPublic: (branchId?: string) =>
    apiClient.get<DoctorPublic[]>('/users/doctors', { params: { branchId } }).then((r) => r.data),
  getOnePublic: (id: string) =>
    apiClient.get<DoctorPublic>(`/users/doctors/${id}`).then((r) => r.data),
};

export const usersApi = {
  me: () => apiClient.get<StaffUser>('/users/me').then((r) => r.data),
  updatePassword: (currentPassword: string, newPassword: string) =>
    apiClient.patch('/users/me/password', { currentPassword, newPassword }),
};
