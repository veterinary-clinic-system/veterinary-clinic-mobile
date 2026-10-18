// Full-screen call UI - mirrors veterinary-clinic-web/src/components/calls/CallOverlay.tsx.
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { RTCView } from 'react-native-webrtc';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/Avatar';
import { colors, space } from '@/ui';
import { useCall } from './call-context';

function Elapsed({ since }: { since: number }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - since) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [since]);
  return <Text style={styles.status}>{`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`}</Text>;
}

function RoundButton({
  icon,
  label,
  onPress,
  tone = 'neutral',
  active,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  tone?: 'neutral' | 'danger' | 'success';
  active?: boolean;
}) {
  const bg = tone === 'danger' ? colors.danger : tone === 'success' ? colors.success : active ? '#fff' : 'rgba(255,255,255,0.18)';
  const fg = tone === 'neutral' && active ? colors.text : '#fff';
  return (
    <View style={styles.btnWrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        style={({ pressed }) => [styles.btn, { backgroundColor: bg }, pressed && styles.pressed]}
      >
        <Ionicons name={icon} size={28} color={fg} />
      </Pressable>
      <Text style={styles.btnLabel}>{label}</Text>
    </View>
  );
}

export function CallOverlay() {
  const call = useCall();
  const phase = call?.state.phase ?? 'idle';
  if (!call || phase === 'idle') return null;

  const { state, localStream, remoteStream } = call;
  const isVideo = state.media === 'VIDEO';
  const remoteHasVideo = !!remoteStream?.getVideoTracks().length;
  const localHasVideo = !!localStream?.getVideoTracks().length && state.camOn;
  const showRemoteVideo = isVideo && phase === 'active' && remoteHasVideo;

  const statusText =
    phase === 'incoming'
      ? isVideo
        ? 'Cuộc gọi video đến'
        : 'Cuộc gọi thoại đến'
      : phase === 'outgoing'
        ? 'Đang gọi…'
        : phase === 'connecting'
          ? 'Đang kết nối…'
          : phase === 'ended'
            ? state.endedText
            : null;

  return (
    <Modal
      visible
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => (phase === 'incoming' ? call.reject() : undefined)}
    >
      <StatusBar style="light" />
      <View style={styles.screen}>
        {showRemoteVideo ? (
          <RTCView streamURL={remoteStream!.toURL()} style={StyleSheet.absoluteFill} objectFit="cover" />
        ) : null}
        <SafeAreaView style={styles.safe}>
          <View style={styles.top}>
            {!showRemoteVideo && <Avatar name={state.peer.fullName} uri={state.peer.avatarUrl} size={112} />}
            <Text style={styles.name} accessibilityRole="header">
              {state.peer.fullName}
            </Text>
            {phase === 'active' && state.connectedAt ? <Elapsed since={state.connectedAt} /> : null}
            {statusText ? <Text style={styles.status}>{statusText}</Text> : null}
            {state.localMediaMissing && phase !== 'ended' ? (
              <Text style={styles.warn}>
                Không truy cập được micro/camera — bạn vẫn nghe và xem được bên kia. Kiểm tra quyền của ứng dụng.
              </Text>
            ) : null}
          </View>

          {isVideo && localHasVideo && phase !== 'ended' ? (
            <View style={styles.pip}>
              <RTCView streamURL={localStream!.toURL()} style={StyleSheet.absoluteFill} objectFit="cover" mirror zOrder={1} />
            </View>
          ) : null}

          {phase === 'incoming' ? (
            <View style={styles.row}>
              <RoundButton icon="close" label="Từ chối" tone="danger" onPress={call.reject} />
              <RoundButton icon={isVideo ? 'videocam' : 'call'} label="Nghe máy" tone="success" onPress={() => void call.accept()} />
            </View>
          ) : phase !== 'ended' ? (
            <View style={styles.controls}>
              <View style={styles.row}>
                <RoundButton
                  icon={state.micOn ? 'mic' : 'mic-off'}
                  label={state.micOn ? 'Tắt micro' : 'Bật micro'}
                  onPress={call.toggleMic}
                  active={!state.micOn}
                />
                <RoundButton
                  icon={state.speakerOn ? 'volume-high' : 'volume-medium-outline'}
                  label={state.speakerOn ? 'Loa ngoài' : 'Loa trong'}
                  onPress={call.toggleSpeaker}
                  active={state.speakerOn}
                />
                {isVideo ? (
                  <RoundButton
                    icon={state.camOn ? 'videocam' : 'videocam-off'}
                    label={state.camOn ? 'Tắt camera' : 'Bật camera'}
                    onPress={call.toggleCam}
                    active={!state.camOn}
                  />
                ) : null}
                {isVideo && localHasVideo ? (
                  <RoundButton icon="camera-reverse" label="Đổi camera" onPress={call.switchCamera} />
                ) : null}
              </View>
              <RoundButton
                icon="call"
                label={phase === 'outgoing' ? 'Huỷ cuộc gọi' : 'Kết thúc'}
                tone="danger"
                onPress={call.hangUp}
              />
            </View>
          ) : null}
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0f172a' },
  safe: { flex: 1, justifyContent: 'space-between', padding: space.xl },
  top: { alignItems: 'center', gap: space.sm, marginTop: space.xl },
  name: { fontSize: 26, fontWeight: '700', color: '#fff', textAlign: 'center' },
  status: { fontSize: 16, color: '#cbd5e1', textAlign: 'center' },
  warn: { fontSize: 13, color: '#fde68a', textAlign: 'center', marginTop: space.sm },
  pip: {
    position: 'absolute',
    right: space.lg,
    bottom: 360,
    width: 110,
    height: 160,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#1e293b',
  },
  controls: { alignItems: 'center', gap: space.xl, marginBottom: space.lg },
  row: { flexDirection: 'row', justifyContent: 'center', gap: space.xl, flexWrap: 'wrap' },
  btnWrap: { alignItems: 'center', gap: space.xs, width: 76 },
  btn: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  btnLabel: { fontSize: 12, color: '#e2e8f0', textAlign: 'center' },
  pressed: { opacity: 0.8 },
});
