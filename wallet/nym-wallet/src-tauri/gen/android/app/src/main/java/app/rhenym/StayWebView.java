// Перенесено из Rhenym скриптом tools/to-wallet.mjs, правьте там
package app.rhenym;

import android.content.Context;
import android.view.View;
import android.webkit.WebView;

/** Скрытую страницу Android замораживает, и связь обрывается. Поэтому в фоне WebView считает себя видимым, а о скрытии страница узнаёт отдельно. */
public class StayWebView extends WebView {
  public volatile boolean keep;
  public StayWebView(Context c) { super(c); setRendererPriorityPolicy(RENDERER_PRIORITY_IMPORTANT, false); }
  @Override protected void onWindowVisibilityChanged(int v) { super.onWindowVisibilityChanged(keep ? View.VISIBLE : v); }
  @Override protected void onVisibilityChanged(View c, int v) { super.onVisibilityChanged(c, keep ? View.VISIBLE : v); }
  public void away(boolean on) { evaluateJavascript("window.__away=" + on + ";document.dispatchEvent(new Event('visibilitychange'))", null); }
}
