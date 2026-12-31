package community.nymwallet.android

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Process
import android.os.SystemClock
import java.io.File

/**
 * Asks to sign in again when the app has been minimised or closed for longer than the chosen number of minutes.
 * It erases the kept session and ends this process, so the recovery phrase leaves the memory too. Messages keep
 * arriving in a process of their own. The app is on screen while either of its windows is, see `Page.seen`.
 */
object AutoLock {
  private const val FILE = "autolock"

  /** When this window was last on screen, in time since the phone started. */
  private const val SEEN = "app-seen"

  /** The same for the chat's window. */
  private const val CHAT = "chat-seen"

  /** Left by the chat when it came back on screen too late, see `Page.late` there. */
  private const val LATE = "wallet-late"

  /** Exists from the time the app came back from the background until `Gate` lets the person into the wallet. */
  private const val ASK = "wallet-ask"

  /** Shorter absences do not count: the person may only have looked something up. */
  private const val GRACE_MS = 60_000L
  private const val DEFAULT = 15
  private val ALLOWED = setOf(0, 1, 5, 15, 30, 60)

  @Volatile private var onScreen = false

  /** Whether this process has shown the app before, so there may be secrets in its memory. */
  @Volatile private var used = false

  fun minutes(context: Context): Int =
    runCatching { File(context.dataDir, FILE).readText().trim().toInt() }.getOrNull()?.takeIf { it in ALLOWED } ?: DEFAULT

  fun set(context: Context, minutes: Int) {
    if (minutes in ALLOWED) File(context.dataDir, FILE).writeText(minutes.toString())
  }

  fun hidden(context: Context) {
    onScreen = false
    seenNow(context)
    wake(context, left(context) ?: return)
  }

  /** Returns true if the app came back too late and this process has to give way to a clean one. */
  fun shown(context: Context): Boolean {
    val late = expired(context)
    if (late) Session.drop(context)
    returned(context, away(context))
    seenNow(context)
    File(context.dataDir, LATE).delete()
    alarms(context).cancel(signal(context))
    onScreen = true
    return (late && used).also { used = true }
  }

  /** Either window is on screen again after this long. The chat calls it too: being there does not open the wallet. */
  fun returned(context: Context, awayMs: Long) {
    if (awayMs > GRACE_MS && Gate.on(context)) runCatching { File(context.dataDir, ASK).createNewFile() }
  }

  /** How long neither window has been on screen. */
  fun away(context: Context): Long {
    val now = SystemClock.elapsedRealtime()
    return now - maxOf(time(context, SEEN, now), time(context, CHAT, now))
  }

  fun asks(context: Context) = Gate.on(context) && File(context.dataDir, ASK).exists()

  fun passed(context: Context) {
    File(context.dataDir, ASK).delete()
  }

  /** What to sign in with instead of asking the person, or nothing. */
  fun session(context: Context): String {
    tidy(context)
    return Session.read(context)
  }

  /** Erases the session if its time is up. */
  fun tidy(context: Context) {
    if (!onScreen && expired(context)) Session.drop(context)
  }

  private fun expired(context: Context) = left(context)?.let { it <= 0 } ?: false

  private fun seenNow(context: Context) {
    runCatching { File(context.dataDir, SEEN).writeText(SystemClock.elapsedRealtime().toString()) }
  }

  private fun time(context: Context, name: String, now: Long) =
    runCatching { File(context.dataDir, name).readText().trim().toLong() }.getOrDefault(0L).takeIf { it <= now } ?: 0L

  /** Milliseconds until the person has to sign in again; null if they do not have to. */
  private fun left(context: Context): Long? {
    val minutes = minutes(context)
    if (minutes == 0 || onScreen) return null
    if (File(context.dataDir, LATE).exists()) return 0
    return minutes * 60_000L - away(context)
  }

  private fun alarms(context: Context) = context.getSystemService(AlarmManager::class.java)

  private fun signal(context: Context) = PendingIntent.getBroadcast(
    context, 0, Intent(context, Receiver::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
  )

  private fun wake(context: Context, after: Long) = alarms(context).setAndAllowWhileIdle(
    AlarmManager.ELAPSED_REALTIME_WAKEUP, SystemClock.elapsedRealtime() + maxOf(after, 1000L), signal(context)
  )

  /** The alarm comes even after Android has frozen or ended the process. */
  class Receiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
      val left = left(context) ?: return
      if (left > 0) return wake(context, left)
      Session.drop(context)
      Process.killProcess(Process.myPid())
    }
  }
}
