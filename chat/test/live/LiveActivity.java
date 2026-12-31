package app.rhenym.live;

import android.app.Activity; import android.os.*; import android.webkit.*; import android.widget.*;
import java.io.*; import app.rhenym.StayService; import java.util.concurrent.ConcurrentHashMap;

/** Только для проверки: два независимых экземпляра приложения рядом, оба в настоящей сети Nym. */
public class LiveActivity extends Activity {
  private final ConcurrentHashMap<String, String> kv = new ConcurrentHashMap<>(); private TextView log;
  private static WebResourceResponse none() { return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0])); }
  private final java.util.List<app.rhenym.StayWebView> all = new java.util.ArrayList<>();
  private WebView side(String host) {
    app.rhenym.StayWebView w = new app.rhenym.StayWebView(this); w.keep = true; all.add(w); WebSettings s = w.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false);
    w.addJavascriptInterface(new Object() {
      @JavascriptInterface public void put(String k, String v) { kv.put(k, v); }
      @JavascriptInterface public String get(String k) { return kv.get(k); }
      @JavascriptInterface public void away(int ms) { runOnUiThread(() -> { w.loadUrl("about:blank"); w.postDelayed(() -> w.loadUrl("https://" + host + "/index.html"), ms); }); }
      @JavascriptInterface public void log(String t) { runOnUiThread(() -> log.append(t + "\n")); }
    }, "Live");
    w.addJavascriptInterface(new Object() {
      @JavascriptInterface public void stay(boolean on) {} @JavascriptInterface public boolean free() { return true; } @JavascriptInterface public void seen() {}
      @JavascriptInterface public void theme(String t) { runOnUiThread(() -> { int c = "light".equals(t) ? 0xfff6f3f8 : "gray".equals(t) ? 0xff3a3b40 : 0xff17151c; getWindow().setStatusBarColor(c); getWindow().setNavigationBarColor(c); }); }
    }, "RhenymAndroid");
    w.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        if (!host.equals(r.getUrl().getHost())) return null; String p = r.getUrl().getPath();
        if (!p.matches("/(index\\.html|app\\.js|live\\.js)")) return none();
        try { return new WebResourceResponse(p.endsWith(".js") ? "text/javascript" : "text/html", "utf-8", getAssets().open(p.substring(1))); } catch (IOException e) { return none(); }
      }
    });
    w.loadUrl("https://" + host + "/index.html"); return w;
  }
  @Override protected void onCreate(Bundle b) {
    super.onCreate(b); WebStorage.getInstance().deleteAllData(); /* каждый запуск с чистого листа */
    LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.VERTICAL); log = new TextView(this); if (getIntent() != null) { try { StayService.bare = true; startForegroundService(new android.content.Intent(this, StayService.class)); } catch (RuntimeException e) { log.append(e + "\n"); } } traffic(); log.setTextSize(11); log.setPadding(20, 90, 20, 8); log.setTextColor(0xffffffff); log.setBackgroundColor(0xff000000);
    l.addView(log, new LinearLayout.LayoutParams(-1, 0, 1)); for (String h : new String[] { "a.live.invalid", "b.live.invalid" }) l.addView(side(h), new LinearLayout.LayoutParams(-1, 0, 1)); setContentView(l);
  }
  private long t0 = System.currentTimeMillis(), b0 = -1; private boolean shown = true;
  private void traffic() { // расход на оба аккаунта, раз в 5 минут
    long b = android.net.TrafficStats.getUidRxBytes(getApplicationInfo().uid) + android.net.TrafficStats.getUidTxBytes(getApplicationInfo().uid); if (b0 >= 0) log.append(String.format("%tR трафик на аккаунт %.1f МБ за 5 мин, окно %s\n", new java.util.Date(), (b - b0) / 2e6, shown ? "открыто" : "свёрнуто")); b0 = b; log.postDelayed(this::traffic, 300000);
  }
  @Override protected void onStop() { super.onStop(); shown = false; for (app.rhenym.StayWebView w : all) w.away(true); } @Override protected void onStart() { super.onStart(); shown = true; for (app.rhenym.StayWebView w : all) w.away(false); }
  @Override public void onBackPressed() { moveTaskToBack(true); }
}
