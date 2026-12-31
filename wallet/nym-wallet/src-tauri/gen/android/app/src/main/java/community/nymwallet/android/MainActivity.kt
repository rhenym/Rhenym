package community.nymwallet.android

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.os.Process
import android.view.View
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowCompat
import app.rhenym.ChatActivity
import app.rhenym.Coins
import app.rhenym.Look
import app.rhenym.Pass
import java.io.File

class MainActivity : TauriActivity() {
  private var page: WebView? = null

  /** The tab the chat asked for, until the page takes it. */
  @Volatile private var route = ""

  /** The person has to sign in again, see `AutoLock`. */
  @Volatile private var late = false

  override fun onCreate(savedInstanceState: Bundle?) {
    // Only one wallet per process, and only in the app's own task: anything else starts it anew. The chat marks
    // with "behind" the wallet that it puts under itself when a notification opened it first.
    if (open || (savedInstanceState == null && !isTaskRoot && !intent.hasExtra("behind"))) {
      keepRoute(intent)
      restart()
    }
    open = true
    val bars = SystemBarStyle.dark(Color.TRANSPARENT)
    enableEdgeToEdge(bars, bars)
    // Behind the wallet there may be the chat, which must not come up when the wallet is left with "back".
    onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() {
        moveTaskToBack(true)
      }
    })
    super.onCreate(savedInstanceState)
    keepRoute(intent)

    // The recovery phrase is shown on screen: keep it out of screenshots and the recent apps list.
    window.setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE)
    // Hide windows of other apps over this one: they could cover what is being confirmed.
    if (Build.VERSION.SDK_INT >= 31) window.setHideOverlayWindows(true)

    // Keep the page clear of the status bar, the gesture bar and the keyboard.
    val content = findViewById<View>(android.R.id.content)
    paint()
    ViewCompat.setOnApplyWindowInsetsListener(content) { view, insets ->
      val area = insets.getInsets(
        WindowInsetsCompat.Type.systemBars() or
          WindowInsetsCompat.Type.displayCutout() or
          WindowInsetsCompat.Type.ime()
      )
      view.setPadding(area.left, area.top, area.right, area.bottom)
      WindowInsetsCompat.CONSUMED
    }
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    keepRoute(intent)
    if (!late) page?.evaluateJavascript("window.onNymRoute && window.onNymRoute()", null)
  }

  override fun onResume() {
    super.onResume()
    if (late) return restart()
    paint() // the theme may have been changed in the chat
  }

  /** While the wallet is on screen it watches for incoming NYM itself, otherwise the chat does. */
  override fun onStart() {
    super.onStart()
    late = AutoLock.shown(this)
    if (late) {
      findViewById<View>(android.R.id.content).visibility = View.INVISIBLE
      return
    }
    Coins.start(this, { false }) {
      runOnUiThread { page?.evaluateJavascript("window.dispatchEvent(new Event('rhenym-coins'))", null) }
    }
  }

  override fun onStop() {
    Coins.stop()
    AutoLock.hidden(this)
    super.onStop()
  }

  /** The app was away for too long: start it anew, with nothing of the old session in memory. */
  private fun restart() {
    startActivity(
      Intent.makeRestartActivityTask(componentName).putExtra("route", route).addFlags(Intent.FLAG_ACTIVITY_NO_ANIMATION)
    )
    Process.killProcess(Process.myPid())
  }

  /** This activity is open to other apps, so only the wallet's own tabs are let through. */
  private fun keepRoute(intent: Intent?) {
    val asked = intent?.getStringExtra("route") ?: return
    if (asked in ROUTES) route = asked
    intent.removeExtra("route")
  }

  /** The window behind the page and the icons in the system bars follow the theme. */
  private fun paint() {
    findViewById<View>(android.R.id.content).setBackgroundColor(Look.back(this))
    val light = Look.light(this)
    WindowCompat.getInsetsController(window, window.decorView).run {
      isAppearanceLightStatusBars = light
      isAppearanceLightNavigationBars = light
    }
  }

  override fun onWebViewCreate(webView: WebView) {
    page = webView
    webView.addJavascriptInterface(Bridge(webView), "NymAndroid")
  }

  private inner class Bridge(private val webView: WebView) {
    /**
     * Signing in and out loads another page in the same webview. The page calls this so that the back
     * button cannot return to the sign-in screens of a session that has already started, or ended.
     */
    @JavascriptInterface
    fun clearHistory() {
      webView.post { webView.clearHistory() }
    }

    /**
     * `phrase` is the chat's own one, computed from the wallet's, `address` is where others can send
     * NYM, `paid` is the outcome of a transfer the chat asked for, or empty, `screen` is what to show
     * first. The chat checks the pass left by `chat_access` itself, so calling this proves nothing.
     */
    @JavascriptInterface
    fun openChat(phrase: String, address: String, paid: String, screen: String) {
      runOnUiThread {
        startActivity(
          Intent(this@MainActivity, ChatActivity::class.java)
            .putExtra("key", phrase)
            .putExtra("address", address)
            .putExtra("paid", paid)
            .putExtra("screen", screen)
            .addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)
        )
        @Suppress("DEPRECATION")
        overridePendingTransition(R.anim.tab_in, R.anim.tab_out)
      }
    }

    /** The recovery phrase in the clipboard: marked as secret and erased after a minute. */
    @JavascriptInterface
    fun copySecret(text: String) {
      runOnUiThread { Secret.copy(this@MainActivity, text) }
    }

    /** What the app remembers about a deleted profile besides the wallet itself. */
    @JavascriptInterface
    fun forget() {
      listOf("coins.json", "pay.json", "chat-seen", "autolock", "wallet-late", "app-seen").forEach { File(dataDir, it).delete() }
      Session.drop(this@MainActivity)
    }

    @JavascriptInterface
    fun readClipboard(): String = runCatching {
      clipboard().primaryClip?.takeIf { it.itemCount > 0 }?.getItemAt(0)?.coerceToText(this@MainActivity)?.toString()
    }.getOrNull().orEmpty()

    @JavascriptInterface
    fun writeClipboard(text: String) {
      runCatching { clipboard().setPrimaryClip(ClipData.newPlainText("", text)) }
    }

    private fun clipboard() = getSystemService(ClipboardManager::class.java)

    @JavascriptInterface
    fun chatReady(): Boolean = Pass.ok(this@MainActivity)

    /** Reaches the chat only if it is running; it stays open if the person let it open without the wallet. */
    @JavascriptInterface
    fun lockChat() {
      sendBroadcast(Intent("app.rhenym.LOCK").setPackage(packageName))
    }

    /**
     * A transfer prepared in the chat. It comes in a private file instead of the intent, because other
     * apps can start this activity but cannot write there.
     */
    @JavascriptInterface
    fun takePayment(): String {
      val file = File(dataDir, "pay.json")
      return runCatching { file.readText().also { file.delete() } }.getOrDefault("")
    }

    @JavascriptInterface
    fun takeRoute(): String = if (late) "" else route.also { route = "" }

    /** What the person has signed in with, so that they need not do it again before the time runs out. */
    @JavascriptInterface
    fun keepSession(json: String) = Session.keep(this@MainActivity, json)

    @JavascriptInterface
    fun session(): String = if (late) "" else AutoLock.session(this@MainActivity)

    @JavascriptInterface
    fun dropSession() = Session.drop(this@MainActivity)

    @JavascriptInterface
    fun autoLock(): Int = AutoLock.minutes(this@MainActivity)

    @JavascriptInterface
    fun setAutoLock(minutes: Int) = AutoLock.set(this@MainActivity, minutes)

    @JavascriptInterface
    fun watchCoins(address: String) = Coins.watch(this@MainActivity, address)

    /** The theme and the language, shared with the chat. */
    @JavascriptInterface
    fun look(): String = Look.read(this@MainActivity)

    @JavascriptInterface
    fun setLook(json: String) {
      Look.write(this@MainActivity, json)
      runOnUiThread { paint() }
    }
  }

  private companion object {
    /** Whether this process has already had a wallet window, open or closed since. */
    var open = false

    val ROUTES = setOf("/chat", "/chat?info", "/balance", "/delegation", "/bonding", "/family", "/pay", "/accounts", "/erased",
      "/settings?general", "/settings?security", "/settings?advanced",
      // opened from the chat, so closing them leads back there
      "/settings?general&chat", "/settings?security&chat", "/settings?advanced&chat")
  }
}
