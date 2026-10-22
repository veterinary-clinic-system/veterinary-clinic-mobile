package expo.modules.incomingcall

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.os.Bundle
import expo.modules.core.interfaces.Package
import expo.modules.core.interfaces.ReactActivityLifecycleListener
import java.lang.ref.WeakReference

class IncomingCallPackage : Package {
  override fun createReactActivityLifecycleListeners(
    activityContext: Context?
  ): List<ReactActivityLifecycleListener> = listOf(IncomingCallActivityListener())
}

/**
 * App được mở từ thông báo cuộc gọi (màn hình toàn màn hình, nút Nghe): hiện trên màn khoá,
 * bật màn hình và tắt chuông của thông báo - từ đây giao diện cuộc gọi trong app đổ chuông.
 * Phải làm ở tầng native vì cờ màn khoá cần đặt trước khi JS kịp chạy.
 */
class IncomingCallActivityListener : ReactActivityLifecycleListener {
  private var activity: WeakReference<Activity>? = null

  override fun onCreate(activity: Activity, savedInstanceState: Bundle?) {
    this.activity = WeakReference(activity)
    handle(activity, activity.intent)
  }

  override fun onResume(activity: Activity) {
    this.activity = WeakReference(activity)
  }

  override fun onNewIntent(intent: Intent?): Boolean {
    activity?.get()?.let { handle(it, intent) }
    // Không "nuốt" intent: expo-linking vẫn phải nhận deep link.
    return false
  }

  private fun handle(activity: Activity, intent: Intent?) {
    if (intent?.getBooleanExtra(IncomingCalls.EXTRA_FROM_CALL, false) != true) return
    IncomingCalls.showWhenLocked(activity, true)
    IncomingCalls.dismiss(activity, intent.getStringExtra(IncomingCalls.EXTRA_CALL_ID))
  }
}
