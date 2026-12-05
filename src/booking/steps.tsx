// The seven booking steps - mirrors veterinary-clinic-web/src/zones/public/booking/steps/*.
import { Image } from 'expo-image';
import { ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Choice } from '@/components/Choice';
import { SelectField } from '@/components/SelectField';
import { COMMON_SYMPTOM_LABEL_VI, CommonSymptom, Gender, SlotStatus } from '@/types/enums';
import { DayAvailability } from '@/types/models';
import { Button, colors, EmptyState, Field, Loading, radius, space } from '@/ui';
import { GENDER_LABEL_VI, specializationLabel } from '@/utils/display';
import {
  formatCurrency,
  formatDate,
  formatDayMonth,
  formatShortWeekday,
  formatWeekday,
  formatWeekdayDateTimeVN,
  formatWeekdayDayMonth,
} from '@/utils/format';
import { petBreedLabel } from '@/utils/pet-display';
import { slotFitsService } from './slot-fit';
import { ANY_DOCTOR, BookingForm, MAX_PHOTOS, MAX_VIDEOS, UploadItem } from './use-booking-form';
import {
  BIRTH_DATE_PLACEHOLDER,
  normalizeNumericInputValue,
  PET_NAME_MAX_LENGTH,
  petDisplayName,
} from '@/utils/pet-input';

function Heading({ title, hint }: { title: string; hint?: string }) {
  return (
    <View style={styles.heading}>
      <Text style={styles.title}>{title}</Text>
      {hint ? <Text style={styles.muted}>{hint}</Text> : null}
    </View>
  );
}

export function StepBranch({ branch }: { branch: BookingForm['branch'] }) {
  if (branch.isLoading) return <Loading />;
  return (
    <View style={styles.stack}>
      <Heading title="Chọn chi nhánh" hint="Chọn nơi thuận tiện nhất để đưa bé đến khám." />
      {(branch.list ?? []).map((b) => (
        <Choice key={b.id} selected={branch.id === b.id} onPress={() => branch.select(b.id)} accessibilityLabel={b.branchName}>
          <Text style={styles.strong}>{b.branchName}</Text>
          <Text style={styles.muted}>{b.address}</Text>
          {b.phone ? <Text style={styles.muted}>{b.phone}</Text> : null}
        </Choice>
      ))}
      {branch.list?.length === 0 && <EmptyState icon="business-outline" title="Chưa có chi nhánh nào mở đặt lịch" />}
    </View>
  );
}

export function StepService({ service }: { service: BookingForm['service'] }) {
  if (service.isLoading) return <Loading />;
  return (
    <View style={styles.stack}>
      <Heading title="Chọn dịch vụ" hint="Thời lượng của dịch vụ quyết định khung giờ nào còn đặt được ở bước sau." />
      {service.list.map((s) => (
        <Choice key={s.id} selected={service.id === s.id} onPress={() => service.select(s.id)} accessibilityLabel={s.item.itemName}>
          <Text style={styles.strong}>{s.item.itemName}</Text>
          {s.item.describe ? <Text style={styles.muted}>{s.item.describe}</Text> : null}
          <Text style={styles.muted}>
            {s.durationMinutes} phút · {formatCurrency(s.item.unitPrice)}
          </Text>
        </Choice>
      ))}
    </View>
  );
}

export function StepDoctor({ doctor, branchName }: { doctor: BookingForm['doctor']; branchName?: string }) {
  return (
    <View style={styles.stack}>
      <Heading title="Chọn bác sĩ" hint={branchName ? `Bác sĩ đang công tác tại ${branchName}.` : undefined} />
      <Choice selected={doctor.id === ANY_DOCTOR} onPress={() => doctor.select(ANY_DOCTOR)} accessibilityLabel="Để phòng khám sắp xếp">
        <Text style={styles.strong}>Để phòng khám sắp xếp</Text>
        <Text style={styles.muted}>Hệ thống tự chọn một bác sĩ đang trống vào khung giờ bạn chọn.</Text>
      </Choice>
      {doctor.isLoading && <Loading />}
      {doctor.list?.map((d) => (
        <Choice key={d.id} selected={doctor.id === d.id} onPress={() => doctor.select(d.id)} accessibilityLabel={d.fullName}>
          <View style={styles.row}>
            <Avatar name={d.fullName} uri={d.avatarUrl} size={44} />
            <View style={styles.flex}>
              <Text style={styles.strong}>{d.fullName}</Text>
              {d.yearOfStart ? <Text style={styles.muted}>Hành nghề từ năm {d.yearOfStart}</Text> : null}
              {d.specialization.length > 0 ? (
                <Text style={styles.muted}>{d.specialization.map(specializationLabel).join(', ')}</Text>
              ) : null}
            </View>
          </View>
        </Choice>
      ))}
      {doctor.list?.length === 0 && (
        <EmptyState
          icon="medkit-outline"
          title="Chi nhánh này chưa có bác sĩ"
          hint='Bạn vẫn đặt lịch được bằng lựa chọn "Để phòng khám sắp xếp", hoặc quay lại chọn chi nhánh khác.'
        />
      )}
    </View>
  );
}

export function StepSchedule({ schedule, service }: { schedule: BookingForm['schedule']; service: BookingForm['service'] }) {
  const days = useMemo(() => schedule.days ?? [], [schedule.days]);
  const visibleDays = useMemo(() => {
    const bookable = days.filter((d) => d.date >= schedule.earliestBookable);
    return bookable.length > 0 ? bookable : days;
  }, [days, schedule.earliestBookable]);
  const [dayDate, setDayDate] = useState<string | null>(() => schedule.selectedSlot?.dayDate ?? null);
  const activeDay: DayAvailability | undefined =
    visibleDays.find((d) => d.date === dayDate) ??
    visibleDays.find((d) => d.slots.some((s) => slotFitsService(d.slots, s, service.duration))) ??
    visibleDays[0];
  const activeDate = activeDay?.date ?? null;
  const activeDayFreeCount = activeDay
    ? activeDay.slots.filter((s) => slotFitsService(activeDay.slots, s, service.duration)).length
    : 0;
  const weekIsFull =
    visibleDays.length > 0 &&
    visibleDays.every((d) => d.slots.every((s) => !slotFitsService(d.slots, s, service.duration)));

  const daysScrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const chipLayoutsRef = useRef<Record<string, { x: number; width: number }>>({});
  const scrollViewportWidthRef = useRef(0);
  const scrollContentWidthRef = useRef(0);
  const lastScrolledTargetRef = useRef<string | null>(null);
  const [canScrollDays, setCanScrollDays] = useState(false);
  const weekSignature = useMemo(() => visibleDays.map((d) => d.date).join(','), [visibleDays]);

  const updateScrollOverflow = useCallback(() => {
    setCanScrollDays(
      scrollViewportWidthRef.current > 0 &&
        scrollContentWidthRef.current > scrollViewportWidthRef.current + 4,
    );
  }, []);

  const scrollChipIntoView = useCallback(
    (targetDate: string | null, animated: boolean) => {
      if (!targetDate) return;
      const layout = chipLayoutsRef.current[targetDate];
      if (!layout) return;
      const viewportWidth = scrollViewportWidthRef.current;
      const offset =
        viewportWidth > 0
          ? Math.max(0, layout.x - (viewportWidth - layout.width) / 2)
          : Math.max(0, layout.x - space.md);
      daysScrollRef.current?.scrollTo({ x: offset, animated });
      if (viewportWidth > 0) {
        lastScrolledTargetRef.current = `${weekSignature}:${targetDate}`;
      }
    },
    [weekSignature],
  );

  useEffect(() => {
    chipLayoutsRef.current = {};
    lastScrolledTargetRef.current = null;
  }, [weekSignature]);

  useEffect(() => {
    scrollChipIntoView(activeDate, true);
  }, [activeDate, scrollChipIntoView]);

  return (
    <View style={styles.stack}>
      <Heading
        title="Chọn ngày và giờ khám"
        hint={`Lịch hẹn sớm nhất là ngày mai (${formatDate(schedule.earliestBookable)}). Cần khám trong hôm nay, vui lòng đến trực tiếp phòng khám.`}
      />
      {service.selected ? (
        <Text style={styles.muted}>
          {service.selected.item.itemName} cần {service.duration} phút liên tục - giờ không đủ chỗ đã bị làm mờ.
        </Text>
      ) : null}
      <View style={styles.row}>
        <Button
          title="‹ Tuần trước"
          variant="secondary"
          disabled={!schedule.canGoPrevWeek}
          onPress={() => {
            setDayDate(null);
            schedule.goToWeek('prev');
          }}
          style={styles.flex}
        />
        <Button
          title="Tuần sau ›"
          variant="secondary"
          onPress={() => {
            setDayDate(null);
            schedule.goToWeek('next');
          }}
          style={styles.flex}
        />
      </View>

      {schedule.isLoading && <Loading />}
      {schedule.isError && <Text style={styles.error}>Không tải được lịch khám. Vui lòng thử lại hoặc chọn tuần khác.</Text>}

      {visibleDays.length > 0 && (
        <>
          <View style={styles.dayStripWrap}>
            {canScrollDays ? (
              <Text style={styles.scrollHint}>Vuốt ngang để xem thêm ngày trong tuần →</Text>
            ) : null}
            <ScrollView
              ref={daysScrollRef}
              horizontal
              showsHorizontalScrollIndicator
              persistentScrollbar
              contentContainerStyle={styles.days}
              onContentSizeChange={(contentWidth) => {
                scrollContentWidthRef.current = contentWidth;
                updateScrollOverflow();
              }}
              onLayout={(e) => {
                scrollViewportWidthRef.current = e.nativeEvent.layout.width;
                updateScrollOverflow();
                if (activeDate && lastScrolledTargetRef.current !== `${weekSignature}:${activeDate}`) {
                  scrollChipIntoView(activeDate, false);
                }
              }}
            >
              {visibleDays.map((d) => {
                const active = d.date === activeDay?.date;
                const free = d.slots.filter((s) => slotFitsService(d.slots, s, service.duration)).length;
                return (
                  <Pressable
                    key={d.date}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`${formatWeekdayDayMonth(d.date)}, ${!d.isBranchOpen ? 'chi nhánh nghỉ' : `${free} giờ trống`}`}
                    onPress={() => setDayDate(d.date)}
                    onLayout={(e) => {
                      const { x, width } = e.nativeEvent.layout;
                      chipLayoutsRef.current[d.date] = { x, width };
                      if (d.date === activeDate && lastScrolledTargetRef.current !== `${weekSignature}:${d.date}`) {
                        scrollChipIntoView(d.date, false);
                      }
                    }}
                    style={[styles.day, active && styles.dayActive]}
                  >
                    <Text style={[styles.dayName, active && styles.onPrimary]}>
                      {formatShortWeekday(d.date)}
                    </Text>
                    <Text style={[styles.dayNum, active && styles.onPrimary]}>{formatDayMonth(d.date)}</Text>
                    <Text style={[styles.dayFree, active && styles.onPrimary]}>
                      {!d.isBranchOpen ? 'Nghỉ' : `${free} trống`}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {activeDay ? (
            <View style={styles.dayHeader}>
              <Text style={styles.dayHeaderTitle}>
                Khung giờ ngày {formatDate(activeDay.date)} ({formatWeekday(activeDay.date)})
              </Text>
              <Text style={styles.dayHeaderMeta}>
                {!activeDay.isBranchOpen
                  ? 'Chi nhánh nghỉ'
                  : activeDayFreeCount > 0
                    ? `${activeDayFreeCount} trống`
                    : 'Hết chỗ'}
              </Text>
            </View>
          ) : null}

          {activeDay && activeDay.slots.length > 0 ? (
            <View style={styles.slots}>
              {activeDay.slots.map((slot) => {
                const fits = slotFitsService(activeDay.slots, slot, service.duration);
                const isPast = slot.status === SlotStatus.PAST;
                const isFree = slot.status === SlotStatus.FREE && fits;
                const selected = schedule.selectedSlot?.startAt === slot.startAt;
                return (
                  <Pressable
                    key={slot.startAt}
                    disabled={!isFree}
                    accessibilityRole="button"
                    accessibilityState={{ selected, disabled: !isFree }}
                    accessibilityLabel={`${slot.start}${isFree ? '' : ' - không khả dụng'}`}
                    onPress={() => schedule.setSelectedSlot({ ...slot, dayDate: activeDay.date })}
                    style={[styles.slot, isFree && styles.slotFree, selected && styles.slotSelected]}
                  >
                    <Text
                      style={[
                        styles.slotText,
                        isFree && styles.slotFreeText,
                        selected && styles.onPrimary,
                        isPast && styles.strike,
                      ]}
                    >
                      {slot.start}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <Text style={styles.muted}>
              {activeDay && !activeDay.isBranchOpen
                ? 'Chi nhánh nghỉ vào ngày này. Hãy chọn ngày khác.'
                : 'Không có khung giờ nào trong ngày này.'}
            </Text>
          )}

          {weekIsFull && (
            <View style={styles.notice}>
              <Text style={styles.body}>
                Tuần này không còn khung giờ nào đủ {service.duration} phút liên tục cho dịch vụ đã chọn.
              </Text>
              <Button
                title="Xem tuần sau ›"
                onPress={() => {
                  setDayDate(null);
                  schedule.goToWeek('next');
                }}
              />
            </View>
          )}
        </>
      )}

      {schedule.selectedSlot ? (
        <Text style={styles.picked} accessibilityLiveRegion="polite">
          Đã chọn: {formatWeekdayDateTimeVN(schedule.selectedSlot.startAt)}
        </Text>
      ) : null}
    </View>
  );
}

export function StepPet({ owner, pet }: { owner: BookingForm['owner']; pet: BookingForm['pet'] }) {
  return (
    <View style={styles.stack}>
      <Heading title="Thông tin người đặt và thú cưng" />
      <View style={styles.notice}>
        <Text style={styles.strong}>{owner.fullName || '—'}</Text>
        <Text style={styles.muted}>
          {owner.phone}
          {owner.email ? ` · ${owner.email}` : ''}
        </Text>
      </View>

      {pet.hasExisting && (
        <View style={styles.row}>
          <Button
            title="Bé đã có hồ sơ"
            variant={pet.mode === 'existing' ? 'primary' : 'secondary'}
            onPress={() => pet.setMode('existing')}
            style={styles.flex}
          />
          <Button
            title="Thêm bé mới"
            variant={pet.mode === 'new' ? 'primary' : 'secondary'}
            onPress={() => pet.setMode('new')}
            style={styles.flex}
          />
        </View>
      )}

      {pet.mode === 'existing' ? (
        (pet.myPets ?? []).map((p) => {
          const displayName = petDisplayName(p);
          return (
            <Choice key={p.id} selected={pet.id === p.id} onPress={() => pet.setId(p.id)} accessibilityLabel={displayName}>
              <View style={styles.row}>
                <Avatar name={displayName} uri={p.avatarUrl} size={44} />
                <View style={styles.flex}>
                  <Text style={styles.strong}>{displayName}</Text>
                  <Text style={styles.muted}>{petBreedLabel(p)}</Text>
                </View>
              </View>
            </Choice>
          );
        })
      ) : (
        <View style={styles.stack}>
          <Field
            label="Tên thú cưng *"
            value={pet.newPet.name}
            maxLength={PET_NAME_MAX_LENGTH}
            onChangeText={(name) => pet.updateNewPet({ name })}
            error={pet.newPetErrors.name}
          />
          <SelectField
            label="Loài"
            value={pet.newPet.speciesId}
            onChange={(speciesId) => pet.updateNewPet({ speciesId, breedId: '' })}
            options={(pet.speciesList ?? []).map((s) => ({ value: s.id, label: s.speciesName }))}
          />
          <SelectField
            label="Giống"
            value={pet.newPet.breedId}
            disabled={!pet.newPet.speciesId}
            placeholder={pet.newPet.speciesId ? 'Chọn giống' : 'Chọn loài trước'}
            onChange={(breedId) => pet.updateNewPet({ breedId })}
            options={(pet.breeds ?? []).map((b) => ({ value: b.id, label: b.breedName }))}
          />
          <View style={styles.wrapRow}>
            {Object.values(Gender).map((g) => (
              <Pressable
                key={g}
                accessibilityRole="radio"
                accessibilityState={{ checked: pet.newPet.gender === g }}
                onPress={() => pet.updateNewPet({ gender: g })}
                style={[styles.chip, pet.newPet.gender === g && styles.chipActive]}
              >
                <Text style={[styles.chipText, pet.newPet.gender === g && styles.onPrimary]}>{GENDER_LABEL_VI[g]}</Text>
              </Pressable>
            ))}
          </View>
          <Field
            label="Cân nặng (kg, không bắt buộc)"
            keyboardType="decimal-pad"
            value={pet.newPet.weight}
            onChangeText={(weight) =>
              pet.updateNewPet({ weight: normalizeNumericInputValue(weight) })
            }
            error={pet.newPetErrors.weight}
          />
          <Field
            label="Ngày sinh (ngày/tháng/năm, không bắt buộc)"
            placeholder={BIRTH_DATE_PLACEHOLDER}
            keyboardType="numbers-and-punctuation"
            value={pet.newPet.birthDate}
            onChangeText={(birthDate) => pet.updateNewPet({ birthDate })}
            error={pet.newPetErrors.birthDate}
          />
        </View>
      )}
    </View>
  );
}

export function StepSymptoms({ symptoms }: { symptoms: BookingForm['symptoms'] }) {
  return (
    <View style={styles.stack}>
      <Heading title="Triệu chứng" hint="Thông tin này giúp bác sĩ chuẩn bị tốt hơn trước buổi khám (không bắt buộc)." />
      <View style={styles.wrapRow}>
        {Object.values(CommonSymptom).map((s) => {
          const on = symptoms.common.includes(s);
          return (
            <Pressable
              key={s}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              onPress={() => symptoms.toggle(s)}
              style={[styles.chip, on && styles.chipActive]}
            >
              <Text style={[styles.chipText, on && styles.onPrimary]}>{COMMON_SYMPTOM_LABEL_VI[s]}</Text>
            </Pressable>
          );
        })}
      </View>
      <Field
        label="Lý do khám / triệu chứng"
        multiline
        value={symptoms.other}
        onChangeText={symptoms.setOther}
        placeholder="Mô tả thêm về tình trạng của thú cưng..."
      />
      <Uploads
        label={`Hình ảnh (tối đa ${MAX_PHOTOS} ảnh)`}
        items={symptoms.photos}
        canAdd={symptoms.photos.length < MAX_PHOTOS}
        onAdd={() => void symptoms.pickPhotos()}
        onRemove={symptoms.removePhoto}
        addTitle="Thêm ảnh"
        showThumb
      />
      <Uploads
        label={`Video (tối đa ${MAX_VIDEOS} video, mỗi video 100 MB)`}
        items={symptoms.videos}
        canAdd={symptoms.videos.length < MAX_VIDEOS}
        onAdd={() => void symptoms.pickVideos()}
        onRemove={symptoms.removeVideo}
        addTitle="Thêm video"
      />
    </View>
  );
}

function Uploads({
  label,
  items,
  canAdd,
  onAdd,
  onRemove,
  addTitle,
  showThumb,
}: {
  label: string;
  items: UploadItem[];
  canAdd: boolean;
  onAdd: () => void;
  onRemove: (id: string) => void;
  addTitle: string;
  showThumb?: boolean;
}) {
  return (
    <View style={styles.stack}>
      <Text style={styles.label}>{label}</Text>
      {items.map((item) => (
        <View key={item.id} style={styles.upload}>
          {showThumb ? <Image source={{ uri: item.uri }} style={styles.uploadThumb} /> : null}
          <View style={styles.flex}>
            <Text style={styles.body} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={item.status === 'error' ? styles.error : styles.muted}>
              {item.status === 'uploading' ? 'Đang tải lên...' : item.status === 'done' ? '✓ Xong' : '⚠ Lỗi tải lên'}
            </Text>
          </View>
          <Button title="Xoá" variant="ghost" onPress={() => onRemove(item.id)} />
        </View>
      ))}
      {canAdd ? <Button title={addTitle} variant="secondary" onPress={onAdd} /> : null}
    </View>
  );
}

export function StepConfirm({ form }: { form: BookingForm }) {
  const { branch, service, doctor, schedule, owner, pet, symptoms, payment, result } = form;
  const rows: [string, string | undefined][] = [
    ['Chi nhánh', branch.selected?.branchName],
    [
      'Dịch vụ',
      service.selected ? `${service.selected.item.itemName} (${formatCurrency(service.selected.item.unitPrice)})` : undefined,
    ],
    ['Bác sĩ', doctor.id ? doctor.selected?.fullName : 'Để phòng khám sắp xếp'],
    [
      'Thời gian',
      schedule.selectedSlot
        ? formatWeekdayDateTimeVN(schedule.selectedSlot.startAt)
        : undefined,
    ],
    ['Người đặt', `${owner.fullName} - ${owner.phone}${owner.email ? ` - ${owner.email}` : ''}`],
    [
      'Thú cưng',
      pet.mode === 'existing'
        ? pet.selectedExisting
          ? petDisplayName(pet.selectedExisting)
          : undefined
        : pet.newPet.name.trim()
          ? `${pet.newPet.name.trim()} (thú cưng mới)`
          : undefined,
    ],
    ['Triệu chứng', symptoms.common.length > 0 ? symptoms.common.map((s) => COMMON_SYMPTOM_LABEL_VI[s]).join(', ') : 'Không có'],
    ...(symptoms.other ? ([['Lý do khám', symptoms.other]] as [string, string][]) : []),
    ['Ảnh đính kèm', `${symptoms.photos.filter((p) => p.status === 'done').length} ảnh`],
  ];
  return (
    <View style={styles.stack}>
      <Heading title="Xác nhận thông tin đặt lịch" />
      <View style={styles.summary}>
        {rows.map(([label, value]) => (
          <View key={label} style={styles.summaryRow}>
            <Text style={styles.muted}>{label}</Text>
            <Text style={styles.body}>{value ?? '—'}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.label}>Hình thức thanh toán</Text>
      <Choice selected={payment.option === 'AT_CLINIC'} onPress={() => payment.setOption('AT_CLINIC')}>
        <Text style={styles.strong}>Thanh toán tại phòng khám</Text>
        <Text style={styles.muted}>Thanh toán sau khi hoàn tất buổi khám.</Text>
      </Choice>
      <Choice selected={payment.option === 'SEPAY_QR'} onPress={() => payment.setOption('SEPAY_QR')}>
        <Text style={styles.strong}>Chuyển khoản trước (QR)</Text>
        <Text style={styles.muted}>Thanh toán trước phí dịch vụ; chi phí phát sinh thanh toán sau.</Text>
      </Choice>
      {result.submitError ? (
        <Text style={styles.error} accessibilityRole="alert">
          {result.submitError}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.md },
  heading: { gap: 4 },
  title: { fontSize: 18, fontWeight: '700', color: colors.text },
  label: { fontSize: 14, fontWeight: '600', color: colors.text },
  strong: { fontSize: 15, fontWeight: '600', color: colors.text },
  body: { fontSize: 14, color: colors.text },
  muted: { fontSize: 13, color: colors.muted },
  error: { fontSize: 14, color: colors.danger },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  flex: { flex: 1 },
  dayStripWrap: { gap: space.xs },
  scrollHint: { fontSize: 12, color: colors.muted },
  days: { gap: space.sm, paddingBottom: space.sm },
  day: {
    width: 76,
    paddingVertical: space.sm,
    alignItems: 'center',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  dayActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  dayName: { fontSize: 12, color: colors.muted },
  dayNum: { fontSize: 16, fontWeight: '700', color: colors.text },
  dayFree: { fontSize: 11, color: colors.muted },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  dayHeaderTitle: { flex: 1, fontSize: 14, fontWeight: '700', color: colors.text },
  dayHeaderMeta: { fontSize: 12, fontWeight: '600', color: colors.primaryDark },
  onPrimary: { color: '#fff' },
  slots: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  slot: {
    width: 76,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    backgroundColor: '#f1f5f9',
  },
  slotFree: { backgroundColor: colors.primarySoft },
  slotSelected: { backgroundColor: colors.primary },
  slotText: { fontSize: 14, color: '#94a3b8', fontWeight: '500' },
  slotFreeText: { color: colors.primaryDark, fontWeight: '600' },
  strike: { textDecorationLine: 'line-through' },
  picked: { fontSize: 15, fontWeight: '600', color: colors.primaryDark },
  notice: { backgroundColor: colors.background, borderRadius: radius.md, padding: space.md, gap: space.sm, borderWidth: 1, borderColor: colors.border },
  chip: {
    paddingHorizontal: space.md,
    minHeight: 40,
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 14, color: colors.text },
  upload: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: space.sm },
  uploadThumb: { width: 48, height: 48, borderRadius: 6, backgroundColor: colors.border },
  summary: { gap: space.md, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: space.lg },
  summaryRow: { gap: 2 },
});
