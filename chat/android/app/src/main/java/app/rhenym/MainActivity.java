package app.rhenym;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Bundle;

/** Окно приложения. Сама страница живёт в {@link Page} и переживает закрытие окна. */
public class MainActivity extends Activity {
  private Page page;
  @Override protected void onCreate(Bundle b) { super.onCreate(b); page = Page.get(this); page.attach(this); getSystemService(android.app.NotificationManager.class).cancel(3); }
  @Override protected void onStart() { super.onStart(); if (Page.one == page) page.visible(true); }
  @Override protected void onStop() { if (Page.one == page) page.visible(false); super.onStop(); }
  @Override public void onRequestPermissionsResult(int c, String[] p, int[] g) {
    if (c == Page.NOTE && page != null) page.battery();
    if (c != Page.CAM || page.cam == null) return;
    if (g.length > 0 && g[0] == PackageManager.PERMISSION_GRANTED) page.cam.grant(page.cam.getResources()); else page.cam.deny();
    page.cam = null;
  }
  @Override protected void onActivityResult(int c, int r, Intent d) { page.result(c, r == RESULT_OK ? d : null); }
  @Override public void onBackPressed() { page.web.evaluateJavascript("!!(window.__back&&window.__back())", v -> { if (!"true".equals(v)) moveTaskToBack(true); }); }
  @Override protected void onDestroy() { if (Page.one == page && page.act == this) { page.detach(this); if (StayService.on) page.hide(); else page.destroy(); } super.onDestroy(); }
}
