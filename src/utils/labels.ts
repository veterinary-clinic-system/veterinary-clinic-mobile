// Copied from veterinary-clinic-web/src/utils/labels.ts (Tailwind class helpers dropped).
import {
  AppointmentStatus,
  DiagnosisSeverity,
  Gender,
  InvoiceSource,
  InvoiceStatus,
  LabTestStatus,
  MedicalRecordStatus,
  PaymentMethod,
  PaymentStatus,
  Role,
  SlotStatus,
  Specialization,
} from '@/types/enums';

export const APPOINTMENT_STATUS_LABEL_VI: Record<AppointmentStatus, string> = {
  [AppointmentStatus.PENDING]: 'Chờ xác nhận',
  [AppointmentStatus.CONFIRMED]: 'Đã xác nhận',
  [AppointmentStatus.CHECKED_IN]: 'Đã check-in',
  [AppointmentStatus.IN_PROGRESS]: 'Đang khám',
  [AppointmentStatus.COMPLETED]: 'Hoàn tất',
  [AppointmentStatus.CANCELLED]: 'Đã hủy',
  [AppointmentStatus.NO_SHOW]: 'Không đến',
};

export const PAYMENT_METHOD_LABEL_VI: Record<PaymentMethod, string> = {
  [PaymentMethod.CASH]: 'Tiền mặt',
  [PaymentMethod.E_WALLET]: 'Ví điện tử',
  [PaymentMethod.CREDIT_CARD]: 'Thẻ tín dụng',
  [PaymentMethod.BANK_TRANSFER]: 'Chuyển khoản',
  [PaymentMethod.QR]: 'Quét mã QR',
};

export const INVOICE_SOURCE_LABEL_VI: Record<InvoiceSource, string> = {
  [InvoiceSource.CLINIC]: 'Khám bệnh',
  [InvoiceSource.POS]: 'Bán lẻ',
};

export const INVOICE_STATUS_LABEL_VI: Record<InvoiceStatus, string> = {
  [InvoiceStatus.PENDING]: 'Chưa thanh toán',
  [InvoiceStatus.PARTIALLY_PAID]: 'Trả một phần',
  [InvoiceStatus.PAID]: 'Đã thanh toán',
  [InvoiceStatus.CANCELLED]: 'Đã hủy',
  [InvoiceStatus.REFUNDED]: 'Đã hoàn tiền',
};

export const INVOICE_STATUS_VARIANT: Record<
  InvoiceStatus,
  'default' | 'success' | 'warning' | 'destructive' | 'outline'
> = {
  [InvoiceStatus.PENDING]: 'warning',
  [InvoiceStatus.PARTIALLY_PAID]: 'warning',
  [InvoiceStatus.PAID]: 'success',
  [InvoiceStatus.CANCELLED]: 'outline',
  [InvoiceStatus.REFUNDED]: 'destructive',
};

export const PAYMENT_STATUS_LABEL_VI: Record<PaymentStatus, string> = {
  [PaymentStatus.PENDING]: 'Chờ xác nhận',
  [PaymentStatus.SUCCESS]: 'Thành công',
  [PaymentStatus.FAILED]: 'Thất bại',
  [PaymentStatus.REFUNDED]: 'Hoàn tiền',
};

export const LAB_TEST_STATUS_LABEL_VI: Record<LabTestStatus, string> = {
  [LabTestStatus.ORDERED]: 'Đã chỉ định',
  [LabTestStatus.IN_PROGRESS]: 'Đang thực hiện',
  [LabTestStatus.COMPLETED]: 'Hoàn tất',
};

export const MEDICAL_RECORD_STATUS_LABEL_VI: Record<MedicalRecordStatus, string> = {
  [MedicalRecordStatus.DRAFT]: 'Đang khám',
  [MedicalRecordStatus.COMPLETED]: 'Đã hoàn tất',
};

export const DIAGNOSIS_SEVERITY_LABEL_VI: Record<DiagnosisSeverity, string> = {
  [DiagnosisSeverity.MILD]: 'Nhẹ',
  [DiagnosisSeverity.MODERATE]: 'Trung bình',
  [DiagnosisSeverity.SEVERE]: 'Nặng',
  [DiagnosisSeverity.CRITICAL]: 'Nguy kịch',
};

export const SLOT_STATUS_LABEL_VI: Record<SlotStatus, string> = {
  [SlotStatus.FREE]: 'Còn trống',
  [SlotStatus.BOOKED]: 'Đã đặt',
  [SlotStatus.BREAK]: 'Bác sĩ nghỉ',
  [SlotStatus.OFF_SHIFT]: 'Ngoài giờ làm',
  [SlotStatus.PAST]: 'Đã qua',
};

export const GENDER_LABEL_VI: Record<Gender, string> = {
  [Gender.MALE]: 'Đực',
  [Gender.FEMALE]: 'Cái',
  [Gender.HERMAPHRODITE]: 'Lưỡng tính',
  [Gender.ASEXUAL]: 'Chưa rõ',
};

export const ROLE_LABEL_VI: Record<Role, string> = {
  [Role.ADMIN]: 'Quản trị viên',
  [Role.MANAGER]: 'Quản lý',
  [Role.DOCTOR]: 'Bác sĩ thú y',
  [Role.RECEPTIONIST]: 'Lễ tân',
  [Role.PHARMACIST]: 'Dược sĩ / thủ kho',
  [Role.STAFF]: 'Nhân viên bán hàng',
  [Role.PET_OWNER]: 'Chủ thú cưng',
};

export const SPECIALIZATION_LABEL_VI: Record<Specialization, string> = {
  [Specialization.GENERAL_PRACTICE]: 'Đa khoa',
  [Specialization.INTERNAL_MEDICINE]: 'Nội khoa',
  [Specialization.SURGERY]: 'Ngoại khoa',
  [Specialization.THERIOGENOLOGY]: 'Sản khoa',
  [Specialization.DERMATOLOGY]: 'Da liễu',
  [Specialization.DENTISTRY]: 'Nha khoa',
  [Specialization.DIAGNOSTIC_IMAGING]: 'Chẩn đoán hình ảnh',
  [Specialization.NUTRITION]: 'Dinh dưỡng',
  [Specialization.ANESTHESIOLOGY]: 'Gây mê',
};
