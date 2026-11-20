/**
 * "BS. Lê Văn An" - thêm chức danh đúng một lần. Tên bác sĩ trong CSDL có khi đã lưu sẵn tiền
 * tố ("BS. Lê Văn An", "Bác sĩ An", "ThS.BS ..."). Mirrors veterinary-clinic-web/src/utils/doctor-name.ts.
 */
export function formatDoctorName(name: string | null | undefined, fallback = 'BS. Chưa cập nhật'): string {
  const trimmed = name?.replace(/^[\s​﻿]+/, '').trim();
  if (!trimmed) return fallback;
  const firstWord = trimmed.split(/\s+/)[0].toLowerCase();
  if (/^(bs|ths|ts|pgs|gs|dr)\b/.test(firstWord) || trimmed.toLowerCase().startsWith('bác sĩ') || /bs\.?$/.test(firstWord)) {
    return trimmed;
  }
  return `BS. ${trimmed}`;
}
