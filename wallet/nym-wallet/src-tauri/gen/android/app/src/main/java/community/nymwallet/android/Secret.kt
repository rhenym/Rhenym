package community.nymwallet.android

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.ClipData
import android.content.ClipDescription
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PersistableBundle
import android.os.SystemClock
import java.io.File
import java.util.UUID

/**
 * Copies a recovery phrase so that keyboards do not show it, and erases it a minute later. The wallet and the
 * chat both use this. If their process ends sooner, an alarm erases the phrase, or else the next opening of the app.
 */
object Secret {
  private const val LIFE_MS = 60_000L

  /** Exists while there may be a phrase of ours in the clipboard. Holds the number of the latest copy, which the chat may have made in its own process. */
  private const val FILE = "clip"
  private const val OURS = "app.rhenym.secret"
  private val ui = Handler(Looper.getMainLooper())

  fun copy(context: Context, text: String) {
    val app = context.applicationContext
    val clipboard = clipboard(app)
    val clip = ClipData.newPlainText("", text)
    clip.description.extras = PersistableBundle().apply {
      putBoolean(if (Build.VERSION.SDK_INT >= 33) ClipDescription.EXTRA_IS_SENSITIVE else "android.content.extra.IS_SENSITIVE", true)
      putBoolean(OURS, true)
    }
    val copy = UUID.randomUUID().toString()
    runCatching { mark(app).writeText(copy) }
    clipboard.setPrimaryClip(clip)
    // the alarm comes a little later than the timer below, which knows whether the phrase is still there
    alarms(app).setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, SystemClock.elapsedRealtime() + LIFE_MS + 5_000, signal(app))

    // something copied later is not ours to erase
    var ours = true
    val changed = ClipboardManager.OnPrimaryClipChangedListener {
      ours = false
      if (latest(app, copy)) forget(app)
    }
    ui.postDelayed({ clipboard.addPrimaryClipChangedListener(changed) }, 500)
    ui.postDelayed({
      clipboard.removePrimaryClipChangedListener(changed)
      if (ours && latest(app, copy)) erase(app)
    }, LIFE_MS)
  }

  /** The app is in front, so Android lets it see what is in the clipboard: a phrase left there by a process that ended goes now. */
  fun tidy(context: Context) {
    if (!mark(context).exists()) return
    if (System.currentTimeMillis() - mark(context).lastModified() in 0 until LIFE_MS) return
    val left = runCatching { clipboard(context).primaryClipDescription?.extras?.getBoolean(OURS) }.getOrNull()
    if (left == true) erase(context) else forget(context)
  }

  private fun erase(context: Context) {
    runCatching {
      val clipboard = clipboard(context)
      if (Build.VERSION.SDK_INT >= 28) clipboard.clearPrimaryClip() else clipboard.setPrimaryClip(ClipData.newPlainText("", ""))
    }
    forget(context)
  }

  private fun forget(context: Context) {
    mark(context).delete()
    alarms(context).cancel(signal(context))
  }

  /** A later copy of a phrase has its own timer and alarm, which an earlier one must leave alone. */
  private fun latest(context: Context, copy: String) = runCatching { mark(context).readText() }.getOrNull() == copy

  private fun mark(context: Context) = File(context.dataDir, FILE)

  private fun clipboard(context: Context) = context.getSystemService(ClipboardManager::class.java)

  private fun alarms(context: Context) = context.getSystemService(AlarmManager::class.java)

  private fun signal(context: Context) = PendingIntent.getBroadcast(
    context, 0, Intent(context, Receiver::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
  )

  /** The process that copied the phrase has ended without erasing it. */
  class Receiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
      if (mark(context).exists()) erase(context)
    }
  }
}
