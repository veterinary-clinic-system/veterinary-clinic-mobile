import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatBankDisplay, SepayQrTicket } from '@/api/appointments.api';
import { colors, radius, space } from '@/ui';
import { formatCurrency } from '@/utils/format';

type CopyField = 'account' | 'amount' | 'content';

export function SepayQrDetails({
  ticket,
  accessibilityLabel,
}: {
  ticket: SepayQrTicket;
  accessibilityLabel?: string;
}) {
  const [copied, setCopied] = useState<CopyField | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const copy = async (field: CopyField, value: string) => {
    await Clipboard.setStringAsync(value);
    setCopied(field);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopied(null), 2000);
  };

  const bankLabel = formatBankDisplay(ticket.bankName, ticket.bankCode);

  return (
    <View style={styles.wrap}>
      <Text style={styles.heading}>Quét mã để thanh toán {formatCurrency(ticket.amount)}</Text>
      <Image
        source={{ uri: ticket.qrImageUrl }}
        style={styles.qr}
        contentFit="contain"
        accessibilityLabel={accessibilityLabel ?? `Mã QR thanh toán hóa đơn ${ticket.invoiceCode}`}
      />
      <View style={styles.details}>
        <DetailRow label="Ngân hàng" value={bankLabel} />
        <DetailRow
          label="Số tài khoản"
          value={ticket.accountNumber}
          mono
          copied={copied === 'account'}
          onCopy={() => void copy('account', ticket.accountNumber)}
        />
        <DetailRow
          label="Số tiền"
          value={formatCurrency(ticket.amount)}
          copied={copied === 'amount'}
          onCopy={() => void copy('amount', String(Math.round(ticket.amount)))}
        />
        <DetailRow
          label="Nội dung chuyển khoản"
          value={ticket.transferContent}
          mono
          copied={copied === 'content'}
          onCopy={() => void copy('content', ticket.transferContent)}
        />
      </View>
      <Text style={styles.hint}>Hệ thống đang tự động chờ xác nhận khi nhận được tiền.</Text>
    </View>
  );
}

function DetailRow({
  label,
  value,
  mono,
  copied,
  onCopy,
}: {
  label: string;
  value: string;
  mono?: boolean;
  copied?: boolean;
  onCopy?: () => void;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.rowText}>
        <Text style={styles.label}>{label}</Text>
        <Text selectable style={[styles.value, mono && styles.mono]}>
          {value}
        </Text>
      </View>
      {onCopy ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Sao chép ${label.toLowerCase()}`}
          onPress={onCopy}
          style={[styles.copyBtn, copied && styles.copyBtnDone]}
        >
          <Ionicons
            name={copied ? 'checkmark-outline' : 'copy-outline'}
            size={14}
            color={copied ? colors.success : colors.primaryDark}
          />
          <Text style={[styles.copyText, copied && styles.copyTextDone]}>
            {copied ? 'Đã chép' : 'Sao chép'}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', alignItems: 'center', gap: space.sm, paddingVertical: space.xs },
  heading: { fontSize: 15, fontWeight: '700', color: colors.text, textAlign: 'center' },
  qr: { width: 220, height: 220, backgroundColor: colors.surface, borderRadius: radius.sm },
  details: {
    width: '100%',
    backgroundColor: colors.background,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.md,
    gap: space.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  rowText: { flex: 1, gap: 2 },
  label: { fontSize: 12, color: colors.muted },
  value: { fontSize: 14, fontWeight: '600', color: colors.text },
  mono: { fontFamily: 'monospace', fontWeight: '700' },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: space.sm,
    paddingVertical: 6,
    borderRadius: radius.sm,
    backgroundColor: colors.primarySoft,
  },
  copyBtnDone: { backgroundColor: colors.successSoft },
  copyText: { fontSize: 12, fontWeight: '600', color: colors.primaryDark },
  copyTextDone: { color: colors.success },
  hint: { fontSize: 12, color: colors.muted, textAlign: 'center' },
});
