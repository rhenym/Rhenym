package community.nymwallet.android

import android.app.Activity
import android.app.KeyguardManager
import android.content.Context
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.hardware.biometrics.BiometricManager.Authenticators
import android.hardware.biometrics.BiometricPrompt
import android.os.Build
import android.os.CancellationSignal
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.LinearLayout
import android.widget.TextView
import app.rhenym.Look
import java.io.File
import javax.crypto.Cipher

/**
 * Asks for the fingerprint, the face or the screen lock of the phone when the person comes back to the wallet.
 * Off until it is turned on in the settings. The chat has a window of its own and is not covered by this.
 */
class Gate(private val activity: Activity) {
  private var cover: View? = null
  private var ask: () -> Unit = {}

  /** The system's window is on screen; from it either `pass` or `fail` follows. */
  private var asking = false
  private var pass: (Cipher?) -> Unit = {}

  /** Ask by itself the next time the wallet is on screen, without a tap on the button. */
  private var due = false

  val closed get() = cover != null

  /** Covers the wallet. `ask` calls `request` with what should happen then, `other` is for signing in without the fingerprint. */
  fun close(ask: () -> Unit, other: () -> Unit) {
    this.ask = ask
    if (closed) return
    due = true
    content().visibility = View.INVISIBLE
    cover = build(other).also { (activity.window.decorView as ViewGroup).addView(it, ViewGroup.LayoutParams(-1, -1)) }
  }

  fun open() {
    cover?.let { (activity.window.decorView as ViewGroup).removeView(it) }
    cover = null
    due = false
    content().visibility = View.VISIBLE
  }

  fun resumed() {
    if (!closed || !due || asking) return
    due = false
    ask()
  }

  fun stopped() {
    // before Android 11 the system asks in a window of its own, which also takes this one off the screen
    if (Build.VERSION.SDK_INT >= 30 || !asking) due = closed
  }

  fun request(cipher: Cipher?, pass: (Cipher?) -> Unit) {
    if (asking) return
    asking = true
    this.pass = pass
    runCatching {
      if (Build.VERSION.SDK_INT >= 30) prompt(cipher) else keyguard()
    }.onFailure { asking = false }
  }

  @androidx.annotation.RequiresApi(30)
  private fun prompt(cipher: Cipher?) {
    val window = BiometricPrompt.Builder(activity)
      .setTitle(title())
      .setAllowedAuthenticators(Authenticators.BIOMETRIC_STRONG or Authenticators.DEVICE_CREDENTIAL)
      .build()
    val answer = object : BiometricPrompt.AuthenticationCallback() {
      override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) = done(true, result.cryptoObject?.cipher)

      override fun onAuthenticationError(code: Int, message: CharSequence?) = done(false, null)
    }
    if (cipher == null) window.authenticate(CancellationSignal(), activity.mainExecutor, answer)
    else window.authenticate(BiometricPrompt.CryptoObject(cipher), CancellationSignal(), activity.mainExecutor, answer)
  }

  @Suppress("DEPRECATION")
  private fun keyguard() =
    activity.startActivityForResult(keyguard(activity).createConfirmDeviceCredentialIntent(title(), null)!!, REQUEST)

  fun result(request: Int, result: Int) {
    if (request == REQUEST) done(result == Activity.RESULT_OK, null)
  }

  private fun done(ok: Boolean, cipher: Cipher?) {
    if (!asking) return
    asking = false
    if (ok) pass(cipher)
  }

  private fun title() = Look.t(activity, "Вход в Rhenym")

  private fun content() = activity.findViewById<View>(android.R.id.content)

  private fun build(other: () -> Unit) = LinearLayout(activity).apply {
    val light = Look.light(activity)
    val text = if (light) 0xff14170f.toInt() else 0xffeef2ea.toInt()
    orientation = LinearLayout.VERTICAL
    gravity = Gravity.CENTER
    setBackgroundColor(Look.back(activity))
    setPadding(dp(32), dp(32), dp(32), dp(32))
    isClickable = true
    filterTouchesWhenObscured = true
    addView(line("Кошелёк закрыт", text, 22f).apply { typeface = Typeface.DEFAULT_BOLD })
    addView(line("Подтвердите, что это вы", text, 16f).apply { alpha = 0.75f })
    addView(line("Открыть", 0xff0b0b0b.toInt(), 17f).apply {
      typeface = Typeface.DEFAULT_BOLD
      background = GradientDrawable().apply {
        cornerRadius = dp(26).toFloat()
        setColor(0xff5bf0a0.toInt())
      }
      button { ask() }
    }, LinearLayout.LayoutParams(-1, dp(52)).apply { topMargin = dp(28) })
    addView(line("Войти по паролю или фразе", text, 16f).apply { button(other) },
      LinearLayout.LayoutParams(-1, dp(52)).apply { topMargin = dp(8) })
  }

  private fun line(words: String, color: Int, size: Float) = TextView(activity).apply {
    text = Look.t(activity, words)
    textSize = size
    gravity = Gravity.CENTER
    setTextColor(color)
    setPadding(0, dp(4), 0, dp(4))
  }

  private fun View.button(action: () -> Unit) {
    isFocusable = true
    filterTouchesWhenObscured = true
    setOnClickListener { action() }
  }

  private fun dp(n: Int) = (n * activity.resources.displayMetrics.density).toInt()

  companion object {
    private const val FILE = "gate"
    private const val REQUEST = 7001

    fun on(context: Context) = File(context.dataDir, FILE).exists() && possible(context)

    /** Without a PIN, a pattern or a password on the phone there is nothing to ask for. */
    fun possible(context: Context) = keyguard(context).isDeviceSecure

    fun set(context: Context, on: Boolean) {
      File(context.dataDir, FILE).run { if (on) createNewFile() else delete() }
    }

    private fun keyguard(context: Context) = context.getSystemService(KeyguardManager::class.java)
  }
}
