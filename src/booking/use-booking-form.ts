// Mirrors veterinary-clinic-web/src/zones/public/booking/use-booking-form.ts for a
// signed-in PET_OWNER: the owner's phone/name come from /users/me (no phone lookup),
// handoff values arrive as route params, and files come from expo-image-picker.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';

import { appointmentsApi, CreateBookingPayload, SepayQrTicket } from '@/api/appointments.api';
import { branchesApi } from '@/api/branches.api';
import { catalogApi } from '@/api/catalog.api';
import { doctorsApi, usersApi } from '@/api/doctors.api';
import { filesApi } from '@/api/files.api';
import { petsApi, speciesApi } from '@/api/pets.api';
import { useAuth } from '@/auth/AuthProvider';
import { describeError } from '@/lib/errors';
import { CommonSymptom, Gender } from '@/types/enums';
import { Appointment, SlotInfo } from '@/types/models';
import { addVnDays, addVnWeeks, todayLocalIso } from '@/utils/format';
import { slotFitsService } from './slot-fit';
import {
  BIRTH_DATE_ERROR,
  normalizePetName,
  toIsoDate,
  validatePetName,
  weightError,
} from '@/utils/pet-input';

export type Step = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export const LAST_STEP: Step = 7;
export const STEP_LABELS = [
  'Chi nhánh',
  'Dịch vụ',
  'Bác sĩ',
  'Thời gian',
  'Thú cưng',
  'Triệu chứng',
  'Xác nhận',
] as const;

/** "Let the clinic pick" - the backend assigns a free doctor. */
export const ANY_DOCTOR = '';

export interface NewPetFormState {
  name: string;
  speciesId: string;
  breedId: string;
  gender: Gender;
  weight: string;
  birthDate: string;
}

const EMPTY_NEW_PET: NewPetFormState = {
  name: '',
  speciesId: '',
  breedId: '',
  gender: Gender.MALE,
  weight: '',
  birthDate: '',
};

export interface UploadItem {
  id: string;
  name: string;
  uri: string;
  status: 'uploading' | 'done' | 'error';
  url?: string;
}

export type SelectedSlot = SlotInfo & { dayDate: string };
export type PetMode = 'existing' | 'new';
export const MAX_PHOTOS = 5;
export const MAX_VIDEOS = 2;

export interface BookingHandoff {
  petId?: string;
  doctorId?: string;
  branchId?: string;
  serviceId?: string;
}

let uploadSeq = 0;

export function useBookingForm(handoff: BookingHandoff) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  // Read the clock once per booking session in VN timezone (rendering must stay pure).
  const [todayKey] = useState(() => todayLocalIso());
  const [step, setStep] = useState<Step>(1);
  const [branchId, setBranchId] = useState(handoff.branchId ?? '');
  const [doctorId, setDoctorId] = useState<string | null>(handoff.doctorId ?? null);
  const [serviceId, setServiceId] = useState(handoff.serviceId ?? '');
  const [weekOf, setWeekOf] = useState(() => addVnDays(todayKey, 1));
  const [selectedSlot, setSelectedSlot] = useState<SelectedSlot | null>(null);
  const [petMode, setPetMode] = useState<PetMode>('existing');
  const [petId, setPetId] = useState(handoff.petId ?? '');
  const [newPet, setNewPet] = useState<NewPetFormState>(EMPTY_NEW_PET);
  const [commonSymptoms, setCommonSymptoms] = useState<CommonSymptom[]>([]);
  const [otherSymptoms, setOtherSymptoms] = useState('');
  const [photos, setPhotos] = useState<UploadItem[]>([]);
  const [videos, setVideos] = useState<UploadItem[]>([]);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [booking, setBooking] = useState<Appointment | null>(null);
  const [paymentOption, setPaymentOption] = useState<'AT_CLINIC' | 'SEPAY_QR'>('AT_CLINIC');
  const [paymentTicket, setPaymentTicket] = useState<SepayQrTicket | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  const branches = useQuery({ queryKey: ['branches'], queryFn: branchesApi.list });
  const doctors = useQuery({
    queryKey: ['doctors', 'public', branchId],
    queryFn: () => doctorsApi.listPublic(branchId),
    enabled: !!branchId,
  });
  const servicesQuery = useQuery({
    queryKey: ['catalog', 'services'],
    queryFn: () => catalogApi.services({ limit: 100 }),
  });
  const services = (servicesQuery.data?.data ?? []).filter((s) => s.active && s.item.active);
  const calendarKey = ['calendar', 'public', branchId, doctorId, weekOf];
  const calendar = useQuery({
    queryKey: calendarKey,
    queryFn: () => appointmentsApi.publicCalendar(branchId, doctorId || undefined, weekOf),
    enabled: !!branchId && doctorId !== null,
  });
  const myPets = useQuery({ queryKey: ['pets', 'mine'], queryFn: petsApi.mine });
  const me = useQuery({ queryKey: ['users', 'me'], queryFn: usersApi.me });
  const speciesList = useQuery({ queryKey: ['species'], queryFn: speciesApi.list });
  const breeds = useQuery({
    queryKey: ['breeds', newPet.speciesId],
    queryFn: () => speciesApi.breedsFor(newPet.speciesId),
    enabled: !!newPet.speciesId,
  });

  const selectedBranch = branches.data?.find((b) => b.id === branchId);
  const selectedDoctor = doctors.data?.find((d) => d.id === doctorId);
  const selectedService = services.find((s) => s.id === serviceId);
  const hasExistingPets = (myPets.data?.length ?? 0) > 0;
  const effectivePetMode: PetMode = hasExistingPets ? petMode : 'new';
  // A petId handed over in route params is only trusted when it belongs to this owner.
  const selectedExistingPet = myPets.data?.find((p) => p.id === petId);
  const serviceDuration = selectedService?.durationMinutes ?? 30;
  const phone = me.data?.phone ?? user?.phone ?? '';
  const ownerFullName = me.data?.fullName ?? '';
  const email = me.data?.email ?? '';

  const earliestBookable = addVnDays(todayKey, 1);
  const canGoPrevWeek = addVnWeeks(weekOf, -1) >= todayKey;

  const newPetNameError = validatePetName(newPet.name);
  const newPetErrors: { name?: string; weight?: string; birthDate?: string } = {};
  if (newPet.name.length > 0 && newPetNameError) {
    newPetErrors.name = newPetNameError;
  }
  // Cùng định dạng ngày/tháng/năm và cùng giới hạn với màn Sửa hồ sơ (utils/pet-input).
  const newPetWeightError = weightError(newPet.weight);
  if (newPetWeightError) newPetErrors.weight = newPetWeightError;
  if (newPet.birthDate.trim() && toIsoDate(newPet.birthDate) === undefined) {
    newPetErrors.birthDate = BIRTH_DATE_ERROR;
  }

  const uploading = [...photos, ...videos].some((i) => i.status === 'uploading');
  const canProceed = (() => {
    switch (step) {
      case 1:
        return !!branchId;
      case 2:
        return !!serviceId;
      case 3:
        return doctorId !== null;
      case 4:
        return !!selectedSlot;
      case 5:
        if (!phone || !ownerFullName) return false;
        if (effectivePetMode === 'existing') return !!selectedExistingPet;
        return !newPetNameError && !!newPet.breedId && !newPetErrors.weight && !newPetErrors.birthDate;
      case 6:
        return !uploading;
      default:
        return true;
    }
  })();

  function goToWeek(direction: 'prev' | 'next') {
    setWeekOf((current) => addVnWeeks(current, direction === 'prev' ? -1 : 1));
  }

  async function pickMedia(kind: 'photo' | 'video') {
    const list = kind === 'photo' ? photos : videos;
    const max = kind === 'photo' ? MAX_PHOTOS : MAX_VIDEOS;
    const room = max - list.length;
    if (room <= 0) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: kind === 'photo' ? ['images'] : ['videos'],
      allowsMultipleSelection: true,
      selectionLimit: room,
      quality: 0.8,
    });
    if (result.canceled) return;
    const setList = kind === 'photo' ? setPhotos : setVideos;
    result.assets.slice(0, room).forEach((asset) => {
      const id = `u${++uploadSeq}`;
      const name = asset.fileName ?? `${kind}-${id}.${kind === 'photo' ? 'jpg' : 'mp4'}`;
      const type = asset.mimeType ?? (kind === 'photo' ? 'image/jpeg' : 'video/mp4');
      setList((prev) => [...prev, { id, name, uri: asset.uri, status: 'uploading' }]);
      filesApi
        .upload(kind === 'photo' ? 'symptom-photos' : 'symptom-videos', { uri: asset.uri, name, type })
        .then((res) =>
          setList((prev) => prev.map((p) => (p.id === id ? { ...p, status: 'done', url: res.url } : p))),
        )
        .catch(() => setList((prev) => prev.map((p) => (p.id === id ? { ...p, status: 'error' } : p))));
    });
  }

  const bookingMutation = useMutation({
    mutationFn: (payload: CreateBookingPayload) => appointmentsApi.createPublicBooking(payload),
  });
  const checkoutMutation = useMutation({
    mutationFn: (appointmentId: string) => appointmentsApi.createPublicCheckout(appointmentId, phone),
    onSuccess: (ticket) => {
      setPaymentTicket(ticket);
      setPaymentError(null);
    },
    onError: (error) =>
      setPaymentError(describeError(error, 'Lịch hẹn đã được tạo nhưng chưa thể mở thanh toán. Vui lòng thử lại.')),
  });

  function submit() {
    if (!selectedSlot || !branchId || doctorId === null || !serviceId) return;
    setSubmitError(null);
    const payload: CreateBookingPayload = {
      phone,
      ownerFullName,
      email: email || undefined,
      branchId,
      doctorId: doctorId || undefined,
      serviceId,
      startAt: selectedSlot.startAt,
      commonSymptoms: commonSymptoms.length > 0 ? commonSymptoms : undefined,
      otherSymptoms: otherSymptoms.trim() || undefined,
      photoUrls: photos.filter((p) => p.status === 'done' && p.url).map((p) => p.url as string),
      videoUrls: videos.filter((v) => v.status === 'done' && v.url).map((v) => v.url as string),
    };
    if (effectivePetMode === 'existing') {
      if (!selectedExistingPet) return;
      payload.petId = selectedExistingPet.id;
    } else {
      payload.newPet = {
        name: normalizePetName(newPet.name),
        speciesId: newPet.speciesId || undefined,
        breedId: newPet.breedId,
        gender: newPet.gender,
        weight: newPet.weight ? Number(newPet.weight.replace(',', '.')) : undefined,
        birthDate: toIsoDate(newPet.birthDate) ?? undefined,
      };
    }
    bookingMutation.mutate(payload, {
      onSuccess: (appointment) => {
        setBooking(appointment);
        void queryClient.invalidateQueries({ queryKey: ['appointments'] });
        void queryClient.invalidateQueries({ queryKey: ['pets', 'mine'] });
        if (paymentOption === 'SEPAY_QR') checkoutMutation.mutate(appointment.id);
      },
      onError: (error) => {
        setSubmitError(describeError(error, 'Đặt lịch thất bại. Vui lòng thử lại.'));
        if (isAxiosError(error) && error.response?.status === 409) {
          // Someone took the slot meanwhile: reload the week and let the owner pick again.
          void queryClient.invalidateQueries({ queryKey: calendarKey });
          setSelectedSlot(null);
          setStep(4);
        }
      },
    });
  }

  return {
    step,
    setStep,
    canProceed,
    branch: {
      id: branchId,
      list: branches.data,
      isLoading: branches.isLoading,
      selected: selectedBranch,
      select: (id: string) => {
        setBranchId(id);
        setDoctorId(null);
        setSelectedSlot(null);
      },
    },
    service: {
      id: serviceId,
      list: services,
      isLoading: servicesQuery.isLoading,
      selected: selectedService,
      duration: serviceDuration,
      select: (id: string) => {
        setServiceId(id);
        setSelectedSlot(null);
      },
    },
    doctor: {
      id: doctorId,
      list: doctors.data,
      isLoading: doctors.isLoading,
      selected: selectedDoctor,
      select: (id: string | null) => {
        setDoctorId(id);
        setSelectedSlot(null);
      },
    },
    schedule: {
      days: calendar.data,
      isLoading: calendar.isLoading,
      isError: calendar.isError,
      selectedSlot,
      setSelectedSlot,
      goToWeek,
      canGoPrevWeek,
      earliestBookable,
      hasFreeSlot: (calendar.data ?? []).some((d) =>
        d.slots.some((s) => slotFitsService(d.slots, s, serviceDuration)),
      ),
    },
    owner: { phone, fullName: ownerFullName, email },
    pet: {
      mode: effectivePetMode,
      setMode: setPetMode,
      hasExisting: hasExistingPets,
      myPets: myPets.data,
      id: petId,
      setId: setPetId,
      selectedExisting: selectedExistingPet,
      newPet,
      newPetErrors,
      updateNewPet: (patch: Partial<NewPetFormState>) => setNewPet((prev) => ({ ...prev, ...patch })),
      speciesList: speciesList.data,
      breeds: breeds.data,
    },
    symptoms: {
      common: commonSymptoms,
      toggle: (s: CommonSymptom) =>
        setCommonSymptoms((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s])),
      other: otherSymptoms,
      setOther: setOtherSymptoms,
      photos,
      videos,
      pickPhotos: () => pickMedia('photo'),
      pickVideos: () => pickMedia('video'),
      removePhoto: (id: string) => setPhotos((prev) => prev.filter((p) => p.id !== id)),
      removeVideo: (id: string) => setVideos((prev) => prev.filter((v) => v.id !== id)),
    },
    payment: {
      option: paymentOption,
      setOption: setPaymentOption,
      ticket: paymentTicket,
      error: paymentError,
      isStarting: checkoutMutation.isPending,
      retry: () => booking && checkoutMutation.mutate(booking.id),
    },
    result: { booking, submitError, submit, isSubmitting: bookingMutation.isPending },
  };
}

export type BookingForm = ReturnType<typeof useBookingForm>;
