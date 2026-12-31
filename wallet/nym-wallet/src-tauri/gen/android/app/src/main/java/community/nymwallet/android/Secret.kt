package community.nymwallet.android

import android.content.ClipData
import android.content.ClipDescription
import android.content.ClipboardManager
import android.content.Context
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PersistableBundle

/** Copies a recovery phrase so that keyboards do not show it, and erases it a minute later. */
object Secret {
  private const val LIFE_MS = 60_000L
  private val ui = Handler(Looper.getMainLooper())

  fun copy(context: Context, text: String) {
    val clipboard = context.applicationContext.getSystemService(ClipboardManager::class.java)
    val clip = ClipData.newPlainText("", text)
    clip.description.extras = PersistableBundle().apply {
      putBoolean(if (Build.VERSION.SDK_INT >= 33) ClipDescription.EXTRA_IS_SENSITIVE else "android.content.extra.IS_SENSITIVE", true)
    }
    clipboard.setPrimaryClip(clip)

    // something copied later is not ours to erase
    var ours = true
    val changed = ClipboardManager.OnPrimaryClipChangedListener { ours = false }
    ui.postDelayed({ clipboard.addPrimaryClipChangedListener(changed) }, 500)
    ui.postDelayed({
      clipboard.removePrimaryClipChangedListener(changed)
      if (ours) runCatching {
        if (Build.VERSION.SDK_INT >= 28) clipboard.clearPrimaryClip() else clipboard.setPrimaryClip(ClipData.newPlainText("", ""))
      }
    }, LIFE_MS)
  }
}
