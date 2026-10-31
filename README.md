# VetCare — app chủ nuôi (Expo)

**Expo SDK 58** · React Native 0.88 · React 19.3 · Expo Router (thư mục route `src/app/`).
Kế hoạch và tiến độ: [`docs/plan/phase-12-mobile-expo.md`](../docs/plan/phase-12-mobile-expo.md).

App chỉ dành cho tài khoản `PET_OWNER`; nhân viên dùng bản web/PWA (`veterinary-clinic-web`).

| Tab | Nội dung | Tương ứng trên web |
|---|---|---|
| Thú cưng | Danh sách bé, hồ sơ 5 tab (tổng quan, lịch sử khám, sức khỏe, lịch hẹn, tài liệu) | `/my/pets`, `/my/pets/:id` |
| Lịch hẹn | Sắp tới / đã khám / đã huỷ, chi tiết, huỷ lịch, đặt lịch 7 bước (kèm QR SePay) | `/my/appointments`, `/booking` |
| Tin nhắn | Hội thoại realtime, gửi ảnh, đã xem, gọi thoại/video WebRTC | `/my/messages` |
| Trợ lý | Chat AI: đánh giá sơ bộ, đặt lịch tự động, tra lịch tiêm/tái khám | `/chat` |
| Tài khoản | Thông tin cá nhân, đổi mật khẩu, thông báo, chính sách quyền riêng tư, xoá tài khoản | `/my/account`, `/privacy` |

## Chạy khi phát triển

App dùng **development build** (không chạy được trong Expo Go: cần `react-native-webrtc` và push).

1. Bật hạ tầng + API (`veterinary-clinic-backend`, cổng 3010).
2. Cài dev build lên máy ảo/điện thoại (bước 3 bên dưới, chỉ làm lại khi đổi phần native).
3. Bật Metro:

   ```bash
   npx expo start --dev-client
   ```

   **Đừng đặt `CI=1`** — Metro ở chế độ CI không theo dõi file, sửa code không có tác dụng.
   Thêm package native rồi build lại thì chạy kèm `--clear` (Metro cũ không thấy file mới).

API: máy ảo Android gọi máy thật qua `http://10.0.2.2:3010/api/v1` (mặc định trong
`eas.json` và `src/config.ts`). Điện thoại thật: đặt `EXPO_PUBLIC_API_BASE_URL` trong
`.env.local` (IP LAN của máy, hoặc tunnel) rồi chạy lại Metro.

**Android 17 (API 37):** app phải có quyền mạng cục bộ (`ACCESS_LOCAL_NETWORK`, nhóm "Thiết
bị ở gần") mới gọi được địa chỉ nội bộ như `10.0.2.2`/IP LAN. Dev launcher hỏi quyền này lúc mở;
từ chối thì mọi request tới Metro/API timeout. Cấp lại: `adb shell pm grant com.vetcare.owner
android.permission.ACCESS_LOCAL_NETWORK`. API công khai (production) không bị ảnh hưởng.

## Build

Build chạy trên **EAS (cloud)** — build cục bộ trên Windows hỏng vì giới hạn đường dẫn 260 ký tự.

```bash
npx eas-cli@latest build --platform android --profile development
```

- Dự án EAS `@khanhtong12345/vetcare-owner`; keystore và khóa FCM V1 nằm trong EAS credentials.
- `google-services.json` bị gitignore → đi qua EAS file env `GOOGLE_SERVICES_JSON`
  (môi trường development), đọc ở `app.config.js`.

### Bản phát hành (preview APK / production AAB)

Bản phát hành gọi API thật, không phải `10.0.2.2`. Mỗi môi trường EAS cần hai biến (bản dev chỉ
có ở môi trường `development`):

```bash
npx eas-cli@latest env:create --environment preview --name EXPO_PUBLIC_API_BASE_URL --value https://<máy-chủ>/api/v1 --visibility plaintext
```
```bash
npx eas-cli@latest env:create --environment preview --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json --visibility secret
```
```bash
npx eas-cli@latest build --platform android --profile preview
```

Thay `preview` bằng `production` cho bản lên Google Play. API phải là HTTPS công khai (Android
chặn HTTP thường và địa chỉ nội bộ trong bản phát hành).

### Cập nhật không cần build lại (EAS Update / OTA)

Từ bản build có `expo-updates` (31/10/2026), mọi thay đổi **chỉ ở JS/TS, giao diện, ảnh** — kể cả
đổi URL API trong biến EAS — đẩy thẳng xuống máy đã cài:

```bash
npx eas-cli@latest update --channel preview --environment preview --platform android --message "mô tả thay đổi"
```

App tải bản mới khi mở, áp dụng ở **lần mở lại sau** (tắt hẳn app rồi mở, tối đa hai lần).
URL API nằm trong biến EAS, không ở `eas.json`, để `eas update` và `eas build` đọc cùng một giá trị —
đổi URL: `eas env:update --environment preview --variable-name EXPO_PUBLIC_API_BASE_URL --value <url-mới>` rồi chạy lệnh update ở trên.

Vẫn phải **build lại** khi đổi native: thêm/gỡ package native, plugin, quyền, `app.json`, nâng SDK,
hoặc đổi `version` (runtimeVersion theo `appVersion` - bản update chỉ tới máy cùng `version`).

## Cuộc gọi khi app đang đóng

Backend gửi push **chỉ dữ liệu** (`kind: 'call'`, 45 s) cho chủ nuôi có máy đã đăng ký. Android
đánh thức tác vụ nền `src/calls/incoming-call-task.ts` (nạp ở `index.ts`, trước expo-router), tác
vụ gọi module native `modules/incoming-call` dựng thông báo kiểu cuộc gọi: nhạc chuông, màn hình
toàn màn hình trên màn khoá, nút **Nghe** (mở `vetcare://messages/<id>?answerCall=<callId>`, app tự
nhận máy khi lời mời tới qua socket) và **Từ chối** (gọi `POST /messaging/calls/:id/decline` bằng
mã ký trong push, không mở app). Push `kind: 'call-ended'` tắt chuông. Sửa module native thì phải
build lại dev client trên EAS. iOS chưa có (cần CallKit).

## Cổng kiểm tra

```bash
npx tsc --noEmit && npx expo lint && npx expo-doctor
```

## Cấu trúc

- `src/app/` — route (Expo Router): `(auth)`, `(tabs)`, các màn chi tiết.
- `src/api/` — chép từ `veterinary-clinic-web/src/api` (đầu mỗi file ghi nguồn; đồng bộ tay).
- `src/types/` — chép nguyên `enums.ts`, `models.ts` của web.
- `src/auth/`, `src/messaging/`, `src/calls/`, `src/push/`, `src/booking/` — logic theo tính năng.
- `src/ui/` — token màu, nút, ô nhập, thẻ, trạng thái rỗng/lỗi, `KeyboardScreen`.

Android 15+ vẽ tràn viền nên cửa sổ không tự co khi bàn phím mở: màn có ô nhập phải bọc trong
`KeyboardScreen` (hoặc `KeyboardAvoidingView behavior="padding"` trong `Modal`).
