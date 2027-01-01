// Перенесено из Rhenym скриптом tools/to-wallet.mjs, правьте там
package app.rhenym;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Bundle;

/** Окно приложения. Сама страница живёт в {@link Page} и переживает закрытие окна. */
public class ChatActivity extends Activity {
  private Page page;
  @Override protected void onCreate(Bundle b) { super.onCreate(b); fit(); String[] k = b == null && (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0 ? took(getIntent()) : null;
    if (!Pass.ok(this) && !(k != null && settings(k))) { closed(); return; }
    if (b == null && isTaskRoot() && join()) return;
    if (b == null && isTaskRoot()) { startActivities(new Intent[] { Intent.makeRestartActivityTask(new android.content.ComponentName(this, community.nymwallet.android.MainActivity.class)).putExtra("behind", behind()), new Intent(this, ChatActivity.class) }); finishAndRemoveTask(); return; }
    if (android.os.Build.VERSION.SDK_INT >= 31) getWindow().setHideOverlayWindows(true); // чужие окна поверх чата, как и поверх кошелька
    if (android.os.Build.VERSION.SDK_INT >= 33) setRecentsScreenshotEnabled(false); page = Page.get(this); if (k != null) page.key(k); page.attach(this); getSystemService(android.app.NotificationManager.class).cancel(3); }
  /** Случайная метка в закрытом файле: кошелёк верит только ей, а не самому слову в команде, которую может прислать любое приложение. */
  private String behind() {
    String s = java.util.UUID.randomUUID().toString();
    try (java.io.FileOutputStream f = new java.io.FileOutputStream(new java.io.File(getDataDir(), "behind"))) { f.write(s.getBytes()); } catch (java.io.IOException e) { return ""; }
    return s;
  }
  /** Уведомление открыло чат отдельно: у приложения нет общего имени вкладки, чтобы в неё не встало чужое окно. Переходим туда, где кошелёк уже открыт. */
  private boolean join() {
    for (android.app.ActivityManager.AppTask t : getSystemService(android.app.ActivityManager.class).getAppTasks()) try {
      android.content.ComponentName c = t.getTaskInfo().baseIntent.getComponent(); if (c == null || !c.getClassName().endsWith(".MainActivity") || t.getTaskInfo().numActivities == 0) continue;
      t.startActivity(this, new Intent(this, ChatActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT), null); finishAndRemoveTask(); return true;
    } catch (RuntimeException e) { android.util.Log.w("Rhenym", "task", e); }
    return false;
  }
  void wallet(String route) { startActivity(new Intent(this, community.nymwallet.android.MainActivity.class).putExtra("route", route).addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT | (isTaskRoot() ? Intent.FLAG_ACTIVITY_NEW_TASK : 0))); overridePendingTransition(community.nymwallet.android.R.anim.tab_in, community.nymwallet.android.R.anim.tab_out); }
  /** Настройки доступны и без пропуска: имя, QR-код и копия истории принадлежат человеку, а не подписке. */
  static boolean settings(String[] k) { return k[3] != null && k[3].startsWith("settings"); }
  /** Фраза чата приходит от кошелька вместе с командой открыть окно; из самой команды её убираем. Команду, которую Android повторяет сам
      (из списка недавних или после выгрузки процесса), не слушаем: иначе чат открылся бы и после выхода из кошелька. */
  private static String[] took(Intent i) { if (i == null || i.getStringExtra("key") == null) return null; String[] k = { i.getStringExtra("key"), i.getStringExtra("address"), i.getStringExtra("paid"), i.getStringExtra("screen") }; for (String x : new String[] { "key", "address", "paid", "screen" }) i.removeExtra(x); return k; }
  @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); String[] k = took(i); if (k == null || page == null || Page.one != page) return; page.key(k); if (!Pass.ok(this) && !page.only) closed(); }
  /** Пропуска нет или он истёк: переписка цела, но открыть её можно после проверки в кошельке. */
  void closed() { android.widget.Toast.makeText(this, Look.t(this, "Чат закрыт. Откройте приложение и проверьте доступ"), android.widget.Toast.LENGTH_LONG).show(); wallet("/chat"); finish(); }
  /** С Android 15 окно рисуется под системными полосами и клавиатурой: отступаем от них сами. */
  private void fit() {
    if (android.os.Build.VERSION.SDK_INT < 35) return;
    findViewById(android.R.id.content).setOnApplyWindowInsetsListener((v, i) -> { android.graphics.Insets a = i.getInsets(android.view.WindowInsets.Type.systemBars() | android.view.WindowInsets.Type.displayCutout() | android.view.WindowInsets.Type.ime()); v.setPadding(a.left, a.top, a.right, a.bottom); return android.view.WindowInsets.CONSUMED; });
  }
  @Override protected void onStart() { super.onStart(); if (page == null) return; if (!Pass.ok(this) && !page.only) { closed(); return; } if (Page.one == page) page.visible(true); }
  @Override protected void onStop() { if (page != null && page.act == this && Page.one == page) page.visible(false); super.onStop(); }
  @Override public void onRequestPermissionsResult(int c, String[] p, int[] g) {
    if (c == Page.NOTE && page != null) page.battery();
    if (c != Page.CAM || page == null || page.cam == null) return;
    if (g.length > 0 && g[0] == PackageManager.PERMISSION_GRANTED) page.cam.grant(page.cam.getResources()); else page.cam.deny();
    page.cam = null;
  }
  @Override protected void onActivityResult(int c, int r, Intent d) { if (page != null) page.result(c, r == RESULT_OK ? d : null); }
  @Override public void onBackPressed() { if (page == null) return; page.web.evaluateJavascript("!!(window.__back&&window.__back())", v -> { if (!"true".equals(v)) moveTaskToBack(true); }); }
  @Override protected void onDestroy() { if (page != null && Page.one == page && page.act == this) { page.detach(this); if (StayService.on) page.hide(); else page.destroy(); } super.onDestroy(); }
}
