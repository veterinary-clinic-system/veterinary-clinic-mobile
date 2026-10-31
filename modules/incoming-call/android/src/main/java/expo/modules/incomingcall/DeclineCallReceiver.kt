package expo.modules.incomingcall

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread

/**
 * Nút "Từ chối" trên thông báo cuộc gọi: tắt chuông và báo máy chủ ngay, không mở app (máy
 * có thể đang khoá). Xác thực bằng mã ký riêng cho cuộc gọi, gửi kèm trong push.
 */
class DeclineCallReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val callId = intent.getStringExtra(IncomingCalls.EXTRA_CALL_ID) ?: return
    IncomingCalls.dismiss(context, callId)

    val url = intent.getStringExtra(IncomingCalls.EXTRA_DECLINE_URL)
    val token = intent.getStringExtra(IncomingCalls.EXTRA_DECLINE_TOKEN)
    if (url.isNullOrBlank() || token.isNullOrBlank()) return

    val pending = goAsync()
    thread {
      try {
        val connection = URL(url).openConnection() as HttpURLConnection
        connection.requestMethod = "POST"
        connection.connectTimeout = 10_000
        connection.readTimeout = 10_000
        connection.doOutput = true
        connection.setRequestProperty("Content-Type", "application/json")
        // Same header as API_EXTRA_HEADERS in src/config.ts (ngrok free plan).
        connection.setRequestProperty("ngrok-skip-browser-warning", "1")
        connection.outputStream.use {
          it.write(JSONObject().put("token", token).toString().toByteArray())
        }
        val status = connection.responseCode
        if (status >= 300) Log.w(LOG_TAG, "Từ chối cuộc gọi $callId: HTTP $status")
        connection.disconnect()
      } catch (error: Exception) {
        Log.w(LOG_TAG, "Không báo được từ chối cuộc gọi $callId", error)
      } finally {
        pending.finish()
      }
    }
  }

  private companion object {
    const val LOG_TAG = "VetCareIncomingCall"
  }
}
