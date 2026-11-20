// Owner subset of veterinary-clinic-web/src/api/pets.api.ts (staff-only routes dropped).
import { apiClient } from './client';
import {
  Appointment,
  Breed,
  Examination,
  Pet,
  PetInvoice,
  PetLabTest,
  PetMedicalHistory,
  PetPrescription,
  Species,
  VaccinationRecordView,
} from '@/types/models';

export const speciesApi = {
  list: () => apiClient.get<Species[]>('/species').then((r) => r.data),
  breedsFor: (speciesId: string) =>
    apiClient.get<Breed[]>(`/species/${speciesId}/breeds`).then((r) => r.data),
};

export interface PetTimelineEntry {
  id: string;
  startAt: string;
  status: string;
  priorityColor: string | null;
  doctor?: { fullName: string };
  examination?: Examination;
}

export interface OwnerPetHealthRecord {
  medicalHistory: PetMedicalHistory[];
  prescriptions: PetPrescription[];
  labTests: PetLabTest[];
  invoices: PetInvoice[];
  vaccinations: VaccinationRecordView[];
}

/** Trường chủ nuôi tự khai được - khớp OWNER_EDITABLE_FIELDS của backend. */
export interface OwnerPetPayload {
  name: string;
  speciesId: string;
  breedId: string;
  gender: Pet['gender'];
  weight?: number;
  birthDate?: string;
  color?: string;
  avatarUrl?: string;
  allergies?: string[];
}

export const petsApi = {
  mine: () => apiClient.get<Pet[]>('/pets/mine').then((r) => r.data),
  getOne: (id: string) => apiClient.get<Pet>(`/pets/${id}`).then((r) => r.data),
  createMine: (payload: OwnerPetPayload) =>
    apiClient.post<Pet>('/pets/mine', payload).then((r) => r.data),
  updateMine: (id: string, payload: Partial<OwnerPetPayload>) =>
    apiClient.patch<Pet>(`/pets/mine/${id}`, payload).then((r) => r.data),
  timeline: (id: string) =>
    apiClient.get<PetTimelineEntry[]>(`/pets/${id}/timeline`).then((r) => r.data),
  /** Xoá hồ sơ tạo nhầm - API trả 409 nếu bé đã có lịch hẹn/hồ sơ khám. */
  removeMine: (id: string) => apiClient.delete(`/pets/mine/${id}`).then(() => undefined),
  ownerHealthRecord: (id: string) =>
    apiClient.get<OwnerPetHealthRecord>(`/pets/mine/${id}/health-record`).then((r) => r.data),

  appointments: (id: string) =>
    apiClient
      .get<Appointment[]>('/appointments/mine')
      .then((r) => r.data.filter((a) => a.petId === id)),
};
