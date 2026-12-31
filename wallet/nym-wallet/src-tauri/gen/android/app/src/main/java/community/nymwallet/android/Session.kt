package community.nymwallet.android

import android.content.Context
import android.os.Build
import android.provider.Settings
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import java.io.File
import java.security.KeyFactory
import java.security.KeyPairGenerator
import java.security.KeyStore
import java.security.PrivateKey
import java.security.PublicKey
import java.security.spec.MGF1ParameterSpec
import java.security.spec.X509EncodedKeySpec
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.OAEPParameterSpec
import javax.crypto.spec.PSource
import javax.crypto.spec.SecretKeySpec

/**
 * Lets the person come back to a closed app without signing in, until the time chosen in the settings runs out.
 * The file is encrypted with a key that the phone's keystore never gives out, holds for one run of the phone
 * only, and is erased by `AutoLock` when the time is up.
 *
 * With `Gate` turned on, from Android 11, the file is sealed instead: the keystore opens it only after the
 * fingerprint or the screen lock, once for each time. Sealing itself needs neither, hence the pair of keys.
 */
object Session {
  private const val FILE = "session"
  private const val KEY = "rhenym-session"
  private const val SEALED = "session-sealed"
  private const val PAIR = "rhenym-session-pair"
  private const val IV = 12
  private const val WRAPPED = 256
  private const val AES = "AES/GCM/NoPadding"
  private const val RSA = "RSA/ECB/OAEPPadding"
  private val oaep = OAEPParameterSpec("SHA-256", "MGF1", MGF1ParameterSpec.SHA1, PSource.PSpecified.DEFAULT)

  /** Grows when the session is dropped, so that a `keep` that has not finished by then leaves nothing behind. */
  @Volatile private var turn = 0

  fun turn() = turn

  @Synchronized
  fun keep(context: Context, secret: String, since: Int = turn) {
    if (since != turn) return
    if (Gate.on(context) && seal(context, secret)) return dropPlain(context)
    runCatching {
      val cipher = Cipher.getInstance(AES).apply { init(Cipher.ENCRYPT_MODE, key() ?: make()) }
      val sealed = cipher.doFinal((boot(context) + "\n" + secret).toByteArray())
      write(context, FILE, cipher.iv + sealed)
      dropSealed(context)
    }.onFailure { drop(context) }
  }

  /** What is kept without a seal. Empty when there is nothing to come back to. */
  @Synchronized
  fun read(context: Context): String {
    val bytes = runCatching { file(context).takeIf { it.exists() }?.readBytes() }.getOrNull() ?: return ""
    return runCatching {
      val cipher = Cipher.getInstance(AES)
      cipher.init(Cipher.DECRYPT_MODE, key()!!, GCMParameterSpec(128, bytes, 0, IV))
      val (run, secret) = String(cipher.doFinal(bytes, IV, bytes.size - IV)).split("\n", limit = 2)
      check(run == boot(context))
      secret
    }.getOrElse {
      drop(context)
      ""
    }
  }

  fun sealed(context: Context) = File(context.dataDir, SEALED).exists()

  /** For the system's window that asks for the fingerprint: it lets this cipher work once. Null if the seal is no longer good. */
  @Synchronized
  fun opener(context: Context): Cipher? = runCatching {
    val (run, _) = parts(context)
    check(run == boot(context))
    Cipher.getInstance(RSA).apply { init(Cipher.DECRYPT_MODE, store().getKey(PAIR, null) as PrivateKey, oaep) }
  }.getOrElse {
    drop(context)
    null
  }

  @Synchronized
  fun open(context: Context, opener: Cipher): String = runCatching {
    val (run, bytes) = parts(context)
    val once = SecretKeySpec(opener.doFinal(bytes, 0, WRAPPED), "AES")
    val cipher = Cipher.getInstance(AES)
    cipher.init(Cipher.DECRYPT_MODE, once, GCMParameterSpec(128, bytes, WRAPPED, IV))
    cipher.updateAAD(run.toByteArray())
    String(cipher.doFinal(bytes, WRAPPED + IV, bytes.size - WRAPPED - IV))
  }.getOrElse {
    drop(context)
    ""
  }

  @Synchronized
  fun drop(context: Context) {
    turn++
    dropPlain(context)
    dropSealed(context)
  }

  private fun dropPlain(context: Context) {
    file(context).delete()
    runCatching { store().deleteEntry(KEY) }
  }

  private fun dropSealed(context: Context) {
    File(context.dataDir, SEALED).delete()
    runCatching { store().deleteEntry(PAIR) }
  }

  /** False if the phone cannot do it: then the session is kept as before and only the window asks for the fingerprint. */
  private fun seal(context: Context, secret: String): Boolean = Build.VERSION.SDK_INT >= 30 && runCatching {
    val run = boot(context)
    val once = KeyGenerator.getInstance("AES").apply { init(256) }.generateKey()
    val wrap = Cipher.getInstance(RSA).apply { init(Cipher.ENCRYPT_MODE, publicKey(), oaep) }
    val cipher = Cipher.getInstance(AES).apply {
      init(Cipher.ENCRYPT_MODE, once)
      updateAAD(run.toByteArray())
    }
    val wrapped = wrap.doFinal(once.encoded).also { check(it.size == WRAPPED) }
    write(context, SEALED, "$run\n".toByteArray() + wrapped + cipher.iv + cipher.doFinal(secret.toByteArray()))
  }.onFailure { dropSealed(context) }.isSuccess

  /** The run of the phone the seal was made in, and the rest of the file. */
  private fun parts(context: Context): Pair<String, ByteArray> {
    val bytes = File(context.dataDir, SEALED).readBytes()
    val end = bytes.indexOf('\n'.code.toByte())
    return String(bytes, 0, end) to bytes.copyOfRange(end + 1, bytes.size)
  }

  private fun write(context: Context, name: String, bytes: ByteArray) {
    val temp = File(context.dataDir, "$name.tmp")
    temp.writeBytes(bytes)
    check(temp.renameTo(File(context.dataDir, name)))
  }

  private fun file(context: Context) = File(context.dataDir, FILE)

  private fun boot(context: Context) = Settings.Global.getString(context.contentResolver, Settings.Global.BOOT_COUNT) ?: "0"

  private fun store() = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }

  private fun key() = store().getKey(KEY, null) as? SecretKey

  private fun make(): SecretKey = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").run {
    init(
      KeyGenParameterSpec.Builder(KEY, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
        .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
        .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
        .setKeySize(256)
        // Only while the phone is unlocked. Before Android 15 some phones refuse such a key even then.
        .apply { if (Build.VERSION.SDK_INT >= 35) setUnlockedDeviceRequired(true) }
        .build()
    )
    generateKey()
  }

  /** Taken out of the keystore's own classes: those would ask for the fingerprint for the public key too. */
  @androidx.annotation.RequiresApi(30)
  private fun publicKey(): PublicKey {
    val key = store().getCertificate(PAIR)?.publicKey ?: makePair()
    return KeyFactory.getInstance("RSA").generatePublic(X509EncodedKeySpec(key.encoded))
  }

  @androidx.annotation.RequiresApi(30)
  private fun makePair(): PublicKey = KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_RSA, "AndroidKeyStore").run {
    initialize(
      KeyGenParameterSpec.Builder(PAIR, KeyProperties.PURPOSE_DECRYPT)
        .setKeySize(WRAPPED * 8)
        .setDigests(KeyProperties.DIGEST_SHA256)
        .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_RSA_OAEP)
        .setUserAuthenticationRequired(true)
        // zero seconds: every use needs a fingerprint or the screen lock of its own
        .setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG or KeyProperties.AUTH_DEVICE_CREDENTIAL)
        .build()
    )
    generateKeyPair().public
  }
}
