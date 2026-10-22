package expo.modules.incomingcall

import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.os.Build
import android.view.WindowManager

/** Phần dùng chung giữa module, receiver "Từ chối" và listener của Activity. */
object IncomingCalls {
  const val TAG = "vetcare-incoming-call"
  const val CHANNEL_ID = "incoming_calls_v1"
  const val EXTRA_FROM_CALL = "vetcare_from_call"
  const val EXTRA_CALL_ID = "vetcare_call_id"
  const val EXTRA_DECLINE_URL = "vetcare_decline_url"
  const val EXTRA_DECLINE_TOKEN = "vetcare_decline_token"

  fun notificationId(callId: String): Int = callId.hashCode()

  /** Kênh riêng cho chuông cuộc gọi: nhạc chuông của máy, rung, hiện trên màn khoá. */
  fun ensureChannel(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = context.getSystemService(NotificationManager::class.java)
    if (manager.getNotificationChannel(CHANNEL_ID) != null) return
    val channel = NotificationChannel(
      CHANNEL_ID,
      "Cuộc gọi đến (toàn màn hình)",
      NotificationManager.IMPORTANCE_HIGH
    ).apply {
      description = "Đổ chuông khi bác sĩ gọi cho bạn"
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      enableVibration(true)
      vibrationPattern = longArrayOf(0, 800, 600, 800, 600, 800)
      setSound(
        RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE),
        AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
          .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
          .build()
      )
    }
    manager.createNotificationChannel(channel)
  }

  /** Tắt chuông của một cuộc gọi, hoặc của mọi cuộc gọi khi `callId` null. */
  fun dismiss(context: Context, callId: String?) {
    val manager = context.getSystemService(NotificationManager::class.java)
    if (callId != null) {
      manager.cancel(TAG, notificationId(callId))
      return
    }
    manager.activeNotifications
      .filter { it.tag == TAG }
      .forEach { manager.cancel(TAG, it.id) }
  }

  /** Cho Activity hiện trên màn khoá và bật màn hình - chỉ trong lúc có cuộc gọi. */
  fun showWhenLocked(activity: Activity, enabled: Boolean) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      activity.setShowWhenLocked(enabled)
      activity.setTurnScreenOn(enabled)
    } else {
      @Suppress("DEPRECATION")
      val flags = WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
        WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
      if (enabled) activity.window.addFlags(flags) else activity.window.clearFlags(flags)
    }
  }
}
