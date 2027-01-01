// Перенесено из Rhenym скриптом tools/to-wallet.mjs, правьте там
package app.rhenym;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.nio.charset.StandardCharsets;

/** Страница приложения. Живёт в процессе, а не в окне: окно можно закрыть, связь останется. */
final class Page {
  static final String HOST = "app.rhenym.invalid";
  static final int SAVE = 1, PICK = 2, CAM = 3, NOTE = 4;
  static Page one; private static boolean split; /** Когда чат последний раз был на экране или его открыл кошелёк. Одно на процесс: новая страница вместо упавшей не начинает срок заново. */
  private static volatile long last = android.os.SystemClock.elapsedRealtime();
  /** Отметка выше настоящая. До этого процесс только запустился, и о прошлом знают лишь файлы. */
  private static volatile boolean met;
  private volatile String key = "", address = "", paid = "", screen = ""; private volatile boolean fresh; volatile boolean only;
  static SharedPreferences prefs(Context c) { return c.getSharedPreferences("MainActivity", Context.MODE_PRIVATE); }
  static Page get(Context c) { if (one == null) one = new Page(c.getApplicationContext()); return one; }

  final Context app; final MutableContextWrapper ctx; final StayWebView web; final Handler ui = new Handler(Looper.getMainLooper());
  ChatActivity act; byte[] toSave; ValueCallback<Uri[]> pick; PermissionRequest cam; private volatile boolean shown; private boolean wasShown, guarded;

  private static WebResourceResponse none() { return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0])); }

  private void shield() { if (act != null) act.getWindow().setFlags(guarded || Build.VERSION.SDK_INT < 33 ? WindowManager.LayoutParams.FLAG_SECURE : 0, WindowManager.LayoutParams.FLAG_SECURE); }
  /** Фон и системные полосы под цвет темы. */
  void paint() {
    boolean light = Look.light(app); int c = Look.back(app);
    web.setBackgroundColor(c); if (act == null) return; Window w = act.getWindow();
    w.setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(c)); w.setStatusBarColor(c); w.setNavigationBarColor(c);
    w.getDecorView().setSystemUiVisibility(light ? View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0);
  }
  /** Страницу без окна Android замораживает. Пока обычное окно закрыто, держим её в невидимом: свой виртуальный экран, на который никто не смотрит. */
  private android.hardware.display.VirtualDisplay den; private Presentation room;
  void hide() {
    if (act != null || room != null) return;
    try {
      android.util.DisplayMetrics m = app.getResources().getDisplayMetrics(); den = app.getSystemService(android.hardware.display.DisplayManager.class).createVirtualDisplay("rhenym", Math.max(320, m.widthPixels), Math.max(480, m.heightPixels), m.densityDpi, null, 0);
      room = new Presentation(app, den.getDisplay()); room.getWindow().addFlags(WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE); room.setContentView(web); room.show();
    } catch (RuntimeException e) { android.util.Log.w("Rhenym", "hidden window", e); unhide(); }
  }
  private void unhide() {
    if (web.getParent() instanceof ViewGroup) ((ViewGroup) web.getParent()).removeView(web);
    if (room != null) try { room.dismiss(); } catch (RuntimeException ignored) {} room = null; if (den != null) den.release(); den = null;
  }
  void attach(ChatActivity a) {
    ChatActivity was = act; detach(act); unhide(); act = a; if (was != null && was != a) was.finish(); // уведомление открыло второе окно: прежнее уже пустое
    ctx.setBaseContext(a); a.setContentView(web); shield(); paint();
    if (wasShown) web.evaluateJavascript("window.__reopen&&window.__reopen()", null); wasShown = true; // окно открыли заново: с паролем спросим его ещё раз
  }
  void detach(ChatActivity a) {
    if (a == null || a != act) return; if (web.getParent() instanceof ViewGroup) ((ViewGroup) web.getParent()).removeView(web);
    if (pick != null) { pick.onReceiveValue(null); pick = null; } cam = null; toSave = null; act = null; ctx.setBaseContext(app);
  }
  void key(String[] k) { key = k[0]; if (k[1] != null) address = k[1]; if (k[2] != null && !k[2].isEmpty()) paid = k[2]; if (k[3] != null) screen = k[3]; only = ChatActivity.settings(k); fresh = met = true; last = android.os.SystemClock.elapsedRealtime(); asked++; web.setVisibility(View.VISIBLE); web.evaluateJavascript("window.__key&&window.__key()", null); }
  /** Пока чат на экране, приложение не в фоне: по этой отметке кошелёк решает, пора ли закрыться (AutoLock.kt). */
  private final Runnable seen = new Runnable() { public void run() {
    ui.removeCallbacks(this); met = true; last = android.os.SystemClock.elapsedRealtime(); try (FileOutputStream f = new FileOutputStream(new File(app.getDataDir(), "chat-seen"))) { f.write(String.valueOf(android.os.SystemClock.elapsedRealtime()).getBytes()); } catch (IOException e) { }
    if (shown) ui.postDelayed(this, 20000);
  } };
  /** Вышел срок, выбранный в кошельке: войти нужно заново. */
  private boolean overdue() { int m = community.nymwallet.android.AutoLock.INSTANCE.minutes(app); return m != 0 && android.os.SystemClock.elapsedRealtime() - last >= m * 60000L; }
  /** Закрыть чат: дальше только через вход в кошелёк. */
  void quit(String route) { key = address = ""; StayService.stop(app); ChatActivity a = act; if (a != null) { if (shown && !route.isEmpty()) a.wallet(route); a.finish(); } destroy(); }
  private int asked;
  /** Открываем экран, только когда страница ответила, что спрашивает вход. Не готова: загружаем её заново уже без фразы. Молчит: закрываем чат. */
  private void cover(int turn, boolean again) {
    web.evaluateJavascript("!!(window.__late&&window.__late())", v -> {
      if (one != this || turn != asked) return;
      if ("true".equals(v)) { asked++; ui.postDelayed(() -> { if (turn + 1 == asked) web.setVisibility(View.VISIBLE); }, 80); return; }
      if (again) web.reload(); ui.postDelayed(() -> { if (one == this && turn == asked) cover(turn, false); }, 250);
    });
  }
  /** Приложение вернулось позже срока, выбранного в кошельке: переписку не показываем, пока страница не спросит вход. */
  private void late() {
    community.nymwallet.android.AutoLock lock = community.nymwallet.android.AutoLock.INSTANCE;
    lock.returned(app, met ? Math.min(android.os.SystemClock.elapsedRealtime() - last, lock.away(app)) : lock.away(app));
    if (!overdue()) return;
    // кошелёк за чатом тоже должен закрыться: само возвращение в чат не продлевает ему срок
    try { new File(app.getDataDir(), "wallet-late").createNewFile(); } catch (IOException e) { }
    key = ""; web.setVisibility(View.INVISIBLE); int turn = ++asked; cover(turn, true); ui.postDelayed(() -> { if (one == this && turn == asked) quit("/chat"); }, 5000);
  }
  void visible(boolean on) { if (on) late(); shown = on; web.away(!on); seen.run(); }
  void destroy() { if (one == this) { one = null; Coins.stop(); } detach(act); unhide(); web.destroy(); }
  private void ask(String name, String type, byte[] data) {
    ui.post(() -> { if (act == null) return; toSave = data; try { act.startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE, name), SAVE); } catch (ActivityNotFoundException e) { toSave = null; } });
  }
  void result(int c, Intent d) {
    Uri u = d == null ? null : d.getData();
    if (c == PICK && pick != null) {
      android.content.ClipData l = d == null ? null : d.getClipData(); Uri[] all = u == null ? null : new Uri[] { u };
      if (l != null && l.getItemCount() > 0) { all = new Uri[l.getItemCount()]; for (int i = 0; i < all.length; i++) all[i] = l.getItemAt(i).getUri(); }
      pick.onReceiveValue(all); pick = null;
    }
    if (c == SAVE) {
      if (u != null && toSave != null) try (OutputStream o = app.getContentResolver().openOutputStream(u)) { o.write(toSave); toast("Файл сохранён"); } catch (Exception e) { toast("Не удалось сохранить файл"); }
      toSave = null;
    }
  }
  /** Без ограничений батареи сообщения приходят вовремя. Сам Android разрешает снять их только нажатием владельца, поэтому просим сразу, один раз. */
  void battery() {
    if (act == null || prefs(app).getBoolean("asked-battery", false) || app.getSystemService(PowerManager.class).isIgnoringBatteryOptimizations(app.getPackageName())) return;
    ui.postDelayed(() -> { if (act == null || !shown) return; prefs(app).edit().putBoolean("asked-battery", true).apply(); try { act.startActivity(new Intent(android.provider.Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + app.getPackageName()))); } catch (RuntimeException ignored) {} }, 1200);
  }
  private void toast(String t) { Toast.makeText(app, Look.t(app, t), Toast.LENGTH_LONG).show(); }

  private Page(Context c) {
    // своё хранилище, отдельное от страницы кошелька; задаётся один раз на процесс
    if (Build.VERSION.SDK_INT >= 28 && !split) { WebView.setDataDirectorySuffix("chat"); split = true; }
    app = c; ctx = new MutableContextWrapper(c); web = new StayWebView(ctx); web.keep = prefs(c).getBoolean("stay", true);
    web.setFilterTouchesWhenObscured(true); // нажатие сквозь чужое окно не засчитываем
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setMediaPlaybackRequiresUserGesture(false);
    web.addJavascriptInterface(new Object() {
      @JavascriptInterface public void save(String name, String text) { ask(name, "application/json", text.getBytes(StandardCharsets.UTF_8)); }
      @JavascriptInterface public void savePhoto(String name, String type, String b64) { ask(name, type, android.util.Base64.decode(b64, android.util.Base64.DEFAULT)); }
      @JavascriptInterface public String look() { return Look.read(app); }
      @JavascriptInterface public void setLook(String json) { Look.write(app, json); ui.post(() -> { paint(); if (StayService.on) StayService.start(app); }); } // уведомление о связи тоже меняет язык
      @JavascriptInterface public boolean hidden() { return !shown; }
      /** Модели речи, вложенные в приложение: их не нужно скачивать. */
      @JavascriptInterface public String speech() { try { return String.join(" ", app.getAssets().list("chat/speech")); } catch (IOException e) { return ""; } }
      /** На экране сид-фраза: снимки экрана и показ в списке недавних запрещены. */
      @JavascriptInterface public void guard(boolean on) { ui.post(() -> { guarded = on; shield(); }); }
      /** Связь в фоне: служба с постоянным уведомлением. Выбор помним, чтобы поднять связь после перезагрузки. */
      @JavascriptInterface public void stay(boolean on) { ui.post(() -> {
        prefs(app).edit().putBoolean("stay", on).apply(); web.keep = on; if (!on || !Pass.ok(app)) { StayService.stop(app); return; }
        if (act != null && Build.VERSION.SDK_INT >= 33 && app.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED && !prefs(app).getBoolean("asked", false)) { prefs(app).edit().putBoolean("asked", true).apply(); act.requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, NOTE); } else battery();
        StayService.start(app);
      }); }
      /** Аккаунт закрыт паролем или его ещё нет: держать связь нечем. */
      @JavascriptInterface public void idle(boolean locked) { ui.post(() -> { boolean alone = act == null; if (alone && locked) StayService.note(app, "phone", 3, "Введите пароль, чтобы получать сообщения", true); StayService.stop(app); if (alone) destroy(); }); }
      @JavascriptInterface public boolean free() { return app.getSystemService(PowerManager.class).isIgnoringBatteryOptimizations(app.getPackageName()); }
      @JavascriptInterface public void askFree() { ui.post(() -> { if (act != null) try { act.startActivity(new Intent(android.provider.Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + app.getPackageName()))); } catch (RuntimeException e) { toast("Откройте настройки батареи в телефоне"); } }); }
      @JavascriptInterface public void seen() { app.getSystemService(NotificationManager.class).cancel(2); }
      /** Сид-фраза в буфере: помечена секретной и стирается через минуту, если её не заменили другим текстом. */
      @JavascriptInterface public void secret(String text) { ui.post(() -> community.nymwallet.android.Secret.INSTANCE.copy(app, text)); }
    }, "RhenymAndroid");
    web.addJavascriptInterface(new Object() {
      private long last;
      /** Без имени и текста: уведомление видно на заблокированном экране. */
      @JavascriptInterface public void show(String sound) { long t = System.currentTimeMillis(); boolean quiet = t - last < 4000; if (!quiet) last = t; StayService.note(app, sound, 2, "Новое сообщение", quiet); } // пачка сообщений звучит один раз
      /** Прослушать звук в настройках. */
      @JavascriptInterface public void play(String s) { ui.post(() -> {
        try {
          int r = StayService.raw(s); if ("none".equals(s)) return;
          if (r == 0) { android.media.Ringtone x = android.media.RingtoneManager.getRingtone(app, android.media.RingtoneManager.getDefaultUri(android.media.RingtoneManager.TYPE_NOTIFICATION)); if (x != null) x.play(); return; }
          android.media.MediaPlayer p = android.media.MediaPlayer.create(app, r, new android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_NOTIFICATION).build(), 0); if (p != null) { p.setOnCompletionListener(android.media.MediaPlayer::release); p.start(); }
        } catch (RuntimeException ignored) {}
      }); }
    }, "RhenymNote");
    web.addJavascriptInterface(new Object() {
      /** Перейти на вкладку кошелька; чат остаётся на связи. */
      @JavascriptInterface public void open(String route) { ui.post(() -> { if (act != null) act.wallet(route); }); }
      /** Фраза чата, которую кошелёк вычислил из своей. Живёт только в памяти, пока работает процесс. */
      @JavascriptInterface public String key() { return key; }
      /** Адрес кошелька: его показываем собеседнику, только когда владелец сам решит. */
      @JavascriptInterface public String address() { return address; }
      /** Когда кончится пробный период, в секундах; 0, если чат оплачен или открыт по стейку. */
      @JavascriptInterface public String trial() { return String.valueOf(Pass.trial(app)); }
      /** Итог перевода, который просил чат. Отдаём один раз. */
      @JavascriptInterface public String paid() { String p = paid; paid = ""; return p; }
      /** Что показать сразу: настройки, если в кошельке нажали вкладку «Чат». Отдаём один раз. */
      @JavascriptInterface public String screen() { String s = screen; screen = ""; return s; }
      /** То же, но не забирая: удаление профиля начинаем раньше, чем откроется чат. */
      @JavascriptInterface public String peek() { return screen; }
      /** Просьба о переводе. Идёт файлом в закрытой папке приложения, а не в команде: подделать её другое приложение не сможет. */
      @JavascriptInterface public void pay(String json) {
        if (json.length() > 1000) return; File t = new File(app.getDataDir(), "pay.tmp");
        try (FileOutputStream o = new FileOutputStream(t)) { o.write(json.getBytes(StandardCharsets.UTF_8)); } catch (IOException e) { return; }
        if (t.renameTo(new File(app.getDataDir(), "pay.json"))) open("/pay");
      }
      /** Окно только что открыл кошелёк, то есть пароль уже спросили. Отвечает «да» один раз. */
      @JavascriptInterface public boolean unlocked() { boolean f = fresh; fresh = false; return f; }
      /** Есть ли пропуск. Без него открываются только настройки. */
      @JavascriptInterface public boolean allowed() { return Pass.ok(app); }
      /** Чат стёр свою часть профиля. Итог лежит в файле: его увидит и кошелёк, который открыли позже, если экран успел погаснуть. */
      @JavascriptInterface public void erased(String json) {
        if (json.length() > 1000) return; File t = new File(app.getDataDir(), "erased.tmp");
        try (FileOutputStream o = new FileOutputStream(t)) { o.write(json.getBytes(StandardCharsets.UTF_8)); } catch (IOException e) { return; }
        t.renameTo(new File(app.getDataDir(), "erased.json"));
      }
      /** Закрыть чат: дальше только через вход в кошелёк. */
      @JavascriptInterface public void quit(String route) { ui.post(() -> Page.this.quit(route)); }
    }, "RhenymWallet");
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        if (!HOST.equals(r.getUrl().getHost())) return null;
        String p = r.getUrl().getPath();
        if (p != null && p.matches("/speech/[a-z_-]+\\.(tzf|onnx)\\.gz")) try { return new WebResourceResponse("application/octet-stream", null, app.getAssets().open("chat/speech/" + p.substring(8) + ".bin")); } catch (IOException e) { return none(); }
        if (!"/index.html".equals(p) && !"/app.js".equals(p)) return none();
        try { return new WebResourceResponse(p.endsWith(".js") ? "text/javascript" : "text/html", "utf-8", app.getAssets().open("chat" + p)); } catch (IOException e) { return none(); }
      }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !HOST.equals(r.getUrl().getHost()); }
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { ChatActivity a = act; String k = key, d2 = address; destroy(); if (a != null) { Page p = get(app); if (shown || !overdue()) { p.key = k; p.address = d2; } p.fresh = shown; a.recreate(); } else if (StayService.on) ui.postDelayed(() -> get(app).hide(), 2000); return true; }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override public void onPermissionRequest(PermissionRequest r) {
        // камера нужна для QR-кодов, микрофон для голосовых; одно разрешение за раз и только пока окно открыто
        String one = r.getResources().length == 1 ? r.getResources()[0] : "", need = PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(one) ? Manifest.permission.CAMERA : PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(one) ? Manifest.permission.RECORD_AUDIO : null;
        if (need == null || act == null || !shown || !HOST.equals(r.getOrigin().getHost())) { r.deny(); return; }
        if (app.checkSelfPermission(need) == PackageManager.PERMISSION_GRANTED) r.grant(r.getResources());
        else { if (cam != null) cam.deny(); cam = r; act.requestPermissions(new String[] { need }, CAM); }
      }
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
        if (act == null) return false; if (pick != null) pick.onReceiveValue(null);
        String[] t = p.getAcceptTypes(); boolean image = t != null && t.length > 0 && t[0].startsWith("image/");
        pick = cb; Intent in;
        boolean many = p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE; // свои стикеры: сразу несколько картинок из любой папки
        if (many) in = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(image ? "image/*" : "*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        else if (!image) in = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
        else if (Build.VERSION.SDK_INT >= 33) in = new Intent(android.provider.MediaStore.ACTION_PICK_IMAGES).setType("image/*");
        else in = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*");
        try { act.startActivityForResult(in, PICK); } catch (ActivityNotFoundException e) { pick = null; return false; }
        return true;
      }
    });
    Coins.start(app, () -> !shown, null);
    // выход из кошелька закрывает и чат. Решаем здесь: страница могла ещё не загрузиться
    BroadcastReceiver out = new BroadcastReceiver() { @Override public void onReceive(Context x, Intent i) { if (one == Page.this) quit(""); } };
    if (Build.VERSION.SDK_INT >= 33) app.registerReceiver(out, new IntentFilter("app.rhenym.LOCK"), Context.RECEIVER_NOT_EXPORTED); else app.registerReceiver(out, new IntentFilter("app.rhenym.LOCK"), "app.rhenym.wallet.INSIDE", null);
    ui.postDelayed(new Runnable() {
      /** Кошелёк отозвал пропуск или он истёк: закрываем чат, даже если он работал в фоне. */
      @Override public void run() {
        if (one != Page.this) return; if (Pass.ok(app)) { ui.postDelayed(this, 30000); return; }
        ChatActivity a = act; StayService.stop(app); if (only && shown) { ui.postDelayed(this, 30000); return; }
        if (a != null && shown) { a.closed(); return; }
        if (!only) StayService.note(app, "phone", 3, "Чат закрыт. Откройте приложение и проверьте доступ", true); if (a != null) a.finish(); else destroy();
      }
    }, 30000);
    web.loadUrl("https://" + HOST + "/index.html");
  }
}
