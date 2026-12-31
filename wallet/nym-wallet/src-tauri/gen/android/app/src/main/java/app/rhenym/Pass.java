// Перенесено из Rhenym скриптом tools/to-wallet.mjs, правьте там
package app.rhenym;

import android.content.Context;
import android.os.SystemClock;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;

/** Пропуск в чат. Его выписывает кошелёк (src-tauri/src/operations/chat.rs), когда блокчейн подтвердил условие. */
public final class Pass {
  private static final long LONGEST = 8L * 24 * 60 * 60; // дольше кошелёк не выдаёт, значит, часы телефона перевели
  public static boolean ok(Context c) { return ahead(c, "until") > 0; }
  /** Конец пробного периода в секундах, если чат открыт только благодаря ему, иначе 0. */
  static long trial(Context c) { return ahead(c, "trial"); }
  private static long ahead(Context c, String name) {
    try (FileInputStream in = new FileInputStream(new File(c.getDataDir(), "data/chat-pass.json"))) {
      byte[] b = new byte[512]; int n = in.read(b); if (n <= 0) return 0;
      org.json.JSONObject o = new org.json.JSONObject(new String(b, 0, n, StandardCharsets.UTF_8)); long at = o.getLong(name), left = at - now(c, o.getLong("until"));
      return left > 0 && left < LONGEST ? at : 0;
    } catch (Exception e) { return 0; }
  }
  /**
   * Время в секундах, которое не идёт назад, пока действует один и тот же пропуск: переведённые часы его не продлят. Помним самое позднее
   * время, которое видели, и сколько телефон работал в тот миг. Новый пропуск кошелёк выписывает по блокчейну, с ним счёт начинается заново.
   */
  private static synchronized long now(Context c, long pass) {
    File f = new File(c.getDataDir(), "chat-clock"); long wall = System.currentTimeMillis() / 1000, up = SystemClock.elapsedRealtime() / 1000, was = 0, wasUp = 0;
    try (FileInputStream in = new FileInputStream(f)) {
      byte[] b = new byte[100]; int n = in.read(b); String[] x = new String(b, 0, Math.max(n, 0), StandardCharsets.UTF_8).split(" ");
      if (x.length == 3 && Long.parseLong(x[0]) == pass) { was = Long.parseLong(x[1]); wasUp = Long.parseLong(x[2]); }
    } catch (java.io.IOException | RuntimeException e) { }
    long now = Math.max(wall, was == 0 ? 0 : up >= wasUp ? was + up - wasUp : was); // up меньше прежнего, если телефон перезагрузили
    if (was == 0 || now - was >= 60 || up < wasUp) {
      File t = new File(c.getDataDir(), "chat-clock." + android.os.Process.myPid()); // пропуск проверяют оба процесса
      try (FileOutputStream o = new FileOutputStream(t)) { o.write((pass + " " + now + " " + up).getBytes(StandardCharsets.UTF_8)); } catch (java.io.IOException e) { return now; }
      if (!t.renameTo(f)) t.delete();
    }
    return now;
  }
}
