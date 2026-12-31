package community.nymwallet.android

import android.content.Context
import android.provider.Settings
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import java.io.File
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Lets the person come back to a closed app without signing in, until the time chosen in the settings runs out.
 * The file is encrypted with a key that the phone's keystore never gives out, holds for one run of the phone
 * only, and is erased by `AutoLock` when the time is up.
 */
object Session {
  private const val FILE = "session"
  private const val KEY = "rhenym-session"
  private const val IV = 12

  fun keep(context: Context, secret: String) {
    runCatching {
      val cipher = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.ENCRYPT_MODE, key() ?: make()) }
      val sealed = cipher.doFinal((boot(context) + "\n" + secret).toByteArray())
      val temp = File(context.dataDir, "$FILE.tmp")
      temp.writeBytes(cipher.iv + sealed)
      check(temp.renameTo(file(context)))
    }.onFailure { drop(context) }
  }

  /** Empty when there is nothing to come back to. */
  fun read(context: Context): String = runCatching {
    val bytes = file(context).takeIf { it.exists() }?.readBytes() ?: return ""
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.DECRYPT_MODE, key()!!, GCMParameterSpec(128, bytes, 0, IV))
    val (run, secret) = String(cipher.doFinal(bytes, IV, bytes.size - IV)).split("\n", limit = 2)
    check(run == boot(context))
    secret
  }.getOrElse {
    drop(context)
    ""
  }

  fun drop(context: Context) {
    file(context).delete()
    runCatching { store().deleteEntry(KEY) }
  }

  fun exists(context: Context) = file(context).exists()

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
        .build()
    )
    generateKey()
  }
}
