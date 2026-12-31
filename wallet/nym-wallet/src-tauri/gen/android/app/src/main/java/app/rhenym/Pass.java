// Перенесено из Rhenym скриптом tools/to-wallet.mjs, правьте там
package app.rhenym;

import android.content.Context;
import java.io.File;
import java.io.FileInputStream;

/** Пропуск в чат. Его выписывает кошелёк (src-tauri/src/operations/chat.rs), когда блокчейн подтвердил условие. */
public final class Pass {
  private static final long LONGEST = 8L * 24 * 60 * 60; // дольше кошелёк не выдаёт, значит, часы телефона перевели
  public static boolean ok(Context c) { return ahead(c, "until") > 0; }
  /** Конец пробного периода в секундах, если чат открыт только благодаря ему, иначе 0. */
  static long trial(Context c) { return ahead(c, "trial"); }
  private static long ahead(Context c, String name) {
    try (FileInputStream in = new FileInputStream(new File(c.getDataDir(), "data/chat-pass.json"))) {
      byte[] b = new byte[512]; int n = in.read(b); if (n <= 0) return 0;
      long at = new org.json.JSONObject(new String(b, 0, n, java.nio.charset.StandardCharsets.UTF_8)).getLong(name), left = at - System.currentTimeMillis() / 1000;
      return left > 0 && left < LONGEST ? at : 0;
    } catch (Exception e) { return 0; }
  }
}
