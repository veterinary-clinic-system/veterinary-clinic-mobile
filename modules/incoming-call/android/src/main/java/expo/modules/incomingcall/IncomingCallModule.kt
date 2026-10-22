package expo.modules.incomingcall

import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.app.NotificationCompat
import androidx.core.app.Person
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

class ShowCallOptions : Record {
  @Field var callId: String = ""
  @Field var callerName: String = ""
  @Field var video: Boolean = false
  /** Deep link mở app khi chạm vào thông báo / màn hình toàn màn hình (đang đổ chuông). */
  @Field var openUrl: String = ""
  /** Deep link của nút "Nghe" - app tự nhận máy khi lời mời tới qua socket. */
  @Field var answerUrl: String = ""
  /** API từ chối cuộc gọi (không cần đăng nhập) và mã ký riêng cho cuộc gọi này. */
  @Field var declineUrl: String = ""
  @Field var declineToken: String = ""
  @Field var timeoutMs: Double = 45000.0
}

/**
 * Chuông cuộc gọi đến kiểu điện thoại: thông báo CallStyle có nút Nghe/Từ chối và màn hình
 * toàn màn hình trên màn khoá (full-screen intent). JS gọi `show` từ tác vụ nền khi nhận push
 * cuộc gọi, kể cả lúc app đã tắt.
 */
class IncomingCallModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("IncomingCall")

    Function("show") { options: ShowCallOptions ->
      show(options)
    }

    Function("dismiss") { callId: String? ->
      IncomingCalls.dismiss(context, callId)
    }

    /** Android 14+: người dùng có thể tắt quyền hiện toàn màn hình cho app. */
    Function("canUseFullScreenIntent") {
      if (Build.VERSION.SDK_INT >= 34) {
        context.getSystemService(NotificationManager::class.java).canUseFullScreenIntent()
      } else {
        true
      }
    }

    Function("openFullScreenIntentSettings") {
      if (Build.VERSION.SDK_INT >= 34) {
        val intent = Intent(
          Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT,
          Uri.parse("package:${context.packageName}")
        ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
      }
    }

    /** Cuộc gọi kết thúc: app thôi hiện trên màn khoá. */
    Function("setShowWhenLocked") { enabled: Boolean ->
      val activity = appContext.currentActivity ?: return@Function
      activity.runOnUiThread { IncomingCalls.showWhenLocked(activity, enabled) }
    }
  }

  private fun viewIntent(ctx: Context, url: String, callId: String): Intent =
    Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
      setPackage(ctx.packageName)
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
      putExtra(IncomingCalls.EXTRA_FROM_CALL, true)
      putExtra(IncomingCalls.EXTRA_CALL_ID, callId)
    }

  private fun smallIcon(ctx: Context): Int {
    val id = ctx.resources.getIdentifier("notification_icon", "drawable", ctx.packageName)
    return if (id != 0) id else ctx.applicationInfo.icon
  }

  private fun show(options: ShowCallOptions) {
    val ctx = context
    IncomingCalls.ensureChannel(ctx)
    val id = IncomingCalls.notificationId(options.callId)
    val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE

    val openPending = PendingIntent.getActivity(
      ctx, id, viewIntent(ctx, options.openUrl, options.callId), flags
    )
    val answerPending = PendingIntent.getActivity(
      ctx, id + 1, viewIntent(ctx, options.answerUrl, options.callId), flags
    )
    val declineIntent = Intent(ctx, DeclineCallReceiver::class.java).apply {
      putExtra(IncomingCalls.EXTRA_CALL_ID, options.callId)
      putExtra(IncomingCalls.EXTRA_DECLINE_URL, options.declineUrl)
      putExtra(IncomingCalls.EXTRA_DECLINE_TOKEN, options.declineToken)
    }
    val declinePending = PendingIntent.getBroadcast(ctx, id + 2, declineIntent, flags)

    val callerName = options.callerName.ifBlank { "Phòng khám" }
    val caller = Person.Builder().setName(callerName).setImportant(true).build()
    val notification = NotificationCompat.Builder(ctx, IncomingCalls.CHANNEL_ID)
      .setSmallIcon(smallIcon(ctx))
      .setColor(0xFF0D9488.toInt())
      .setContentTitle(callerName)
      .setContentText(if (options.video) "Cuộc gọi video đến" else "Cuộc gọi thoại đến")
      .setCategory(NotificationCompat.CATEGORY_CALL)
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setOngoing(true)
      .setAutoCancel(false)
      .setTimeoutAfter(options.timeoutMs.toLong())
      .setContentIntent(openPending)
      .setFullScreenIntent(openPending, true)
      .setStyle(
        NotificationCompat.CallStyle
          .forIncomingCall(caller, declinePending, answerPending)
          .setIsVideo(options.video)
      )
      .build()
    // Lặp lại nhạc chuông tới khi nghe/từ chối/hết giờ.
    notification.flags = notification.flags or Notification.FLAG_INSISTENT

    ctx.getSystemService(NotificationManager::class.java)
      .notify(IncomingCalls.TAG, id, notification)
  }
}
