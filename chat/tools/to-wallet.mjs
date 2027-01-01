// Переносит чат в Android-проект кошелька: node tools/to-wallet.mjs <путь к nym-wallet>
import fs from 'node:fs'; import path from 'node:path';
const w = process.argv[2], app = path.join(w, 'src-tauri/gen/android/app/src/main'), src = 'android/app/src/main';
const mk = d => fs.mkdirSync(d, { recursive: true }), put = (f, t) => { mk(path.dirname(f)); fs.writeFileSync(f, t); }, one = (s, a, b) => { if (s.split(a).length !== 2) throw Error('не нашлось: ' + a); return s.replace(a, () => b); };
for (const f of ['index.html', 'app.js']) put(path.join(app, 'assets/chat', f), fs.readFileSync('dist/' + f)); // весь код в app.js, встроенного нет
// речь распознаём без скачивания. Окончание .bin: файлы уже сжаты, второй раз их не сжимаем (см. androidResources в build.gradle.kts)
for (const f of ['en-ru-uk.tzf.gz', 'silero_vad.onnx.gz']) put(path.join(app, 'assets/chat/speech', f + '.bin'), fs.readFileSync('models/' + f));
for (const f of fs.readdirSync(src + '/res/raw')) put(path.join(app, 'res/raw', 'chat_' + f), fs.readFileSync(src + '/res/raw/' + f));
put(path.join(app, 'res/drawable/chat_st.xml'), fs.readFileSync(src + '/res/drawable/st.xml'));
const J = path.join(app, 'java/app/rhenym'), R = '\nimport community.nymwallet.android.R;\n', head = '// Перенесено из Rhenym скриптом tools/to-wallet.mjs, правьте там\n';
const read = f => fs.readFileSync(`${src}/java/app/rhenym/${f}.java`, 'utf8').replace(/\bMainActivity\b(?!")/g, 'ChatActivity');
put(J + '/Look.java', head + read('Look'));
put(J + '/StayWebView.java', head + read('StayWebView'));
let s = read('StayService').replace(/R\.raw\.s_/g, 'R.raw.chat_s_').replace(/R\.drawable\.st\b/g, 'R.drawable.chat_st'); s = one(s, 'Intent.FLAG_ACTIVITY_SINGLE_TOP', 'Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT');
put(J + '/StayService.java', head + one(s, 'package app.rhenym;\n', 'package app.rhenym;\n' + R));
s = read('BootReceiver'); put(J + '/BootReceiver.java', head + one(s, 'if (Page.prefs(c)', 'if (Pass.ok(c) && Page.prefs(c)'));
s = read('Page');
s = one(s, 'if (!on) { StayService.stop(app); return; }', 'if (!on || !Pass.ok(app)) { StayService.stop(app); return; }'); // без пропуска связь не держим
s = one(s, 'app = c; ctx =', `// своё хранилище, отдельное от страницы кошелька; задаётся один раз на процесс
    if (Build.VERSION.SDK_INT >= 28 && !split) { WebView.setDataDirectorySuffix("chat"); split = true; }
    app = c; ctx =`);
// до Android 13 спрятать переписку в списке недавних можно только вместе со снимками экрана
s = one(s, 'setFlags(guarded ?', 'setFlags(guarded || Build.VERSION.SDK_INT < 33 ?');
s = one(s, 'static Page one;', `static Page one; private static boolean split; /** Когда чат последний раз был на экране или его открыл кошелёк. Одно на процесс: новая страница вместо упавшей не начинает срок заново. */
  private static volatile long last = android.os.SystemClock.elapsedRealtime();
  /** Отметка выше настоящая. До этого процесс только запустился, и о прошлом знают лишь файлы. */
  private static volatile boolean met;
  private volatile String key = "", address = "", paid = "", screen = ""; private volatile boolean fresh; volatile boolean only;`);
s = one(s, '  void visible(boolean on)', `  void key(String[] k) { key = k[0]; if (k[1] != null) address = k[1]; if (k[2] != null && !k[2].isEmpty()) paid = k[2]; if (k[3] != null) screen = k[3]; only = ChatActivity.settings(k); fresh = met = true; last = android.os.SystemClock.elapsedRealtime(); asked++; web.setVisibility(View.VISIBLE); web.evaluateJavascript("window.__key&&window.__key()", null); }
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
  void visible(boolean on)`);
s = one(s, '{ shown = on; web.away(!on); }', '{ if (on) late(); shown = on; web.away(!on); seen.run(); }');
s = one(s, '    web.loadUrl("https://" + HOST + "/index.html");', `    Coins.start(app, () -> !shown, null);
    web.loadUrl("https://" + HOST + "/index.html");`);
s = one(s, 'void destroy() { if (one == this) one = null;', 'void destroy() { if (one == this) { one = null; Coins.stop(); }');
// страница упала, а окно на месте: фразу держим в памяти сами, повторно из команды окна её не берём
s = one(s, 'ChatActivity a = act; destroy(); if (a != null) a.recreate();', 'ChatActivity a = act; String k = key, d2 = address; destroy(); if (a != null) { Page p = get(app); if (shown || !overdue()) { p.key = k; p.address = d2; } p.fresh = shown; a.recreate(); }');
s = one(s, 'app.getAssets().open(p.substring(1))', 'app.getAssets().open("chat" + p)'); s = one(s, 'getAssets().list("speech")', 'getAssets().list("chat/speech")'); s = one(s, 'app.getAssets().open("speech/"', 'app.getAssets().open("chat/speech/"');
s = one(s, '    web.setWebViewClient(', `    web.addJavascriptInterface(new Object() {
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
    web.setWebViewClient(`);
// сид-фразу в буфере стирает общий с кошельком код: он сработает и тогда, когда этот процесс уже закрыт
s = s.replace(/public void secret\(String text\) \{[^]*?\n      \}\); \}/, () => 'public void secret(String text) { ui.post(() -> community.nymwallet.android.Secret.INSTANCE.copy(app, text)); }'); if (!s.includes('Secret.INSTANCE')) throw Error('не нашлось: secret');
s = one(s, '    web.loadUrl(', `    // выход из кошелька закрывает и чат. Решаем здесь: страница могла ещё не загрузиться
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
    web.loadUrl(`);
put(J + '/Page.java', head + s);
s = read('MainActivity');
// чат открыли из уведомления, а кошелька в этой вкладке ещё нет: кладём его под чат, чтобы у приложения была одна вкладка
s = one(s, 'super.onCreate(b); page =', `super.onCreate(b); fit(); String[] k = b == null && (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0 ? took(getIntent()) : null;
    if (!Pass.ok(this) && !(k != null && settings(k))) { closed(); return; }
    if (b == null && isTaskRoot() && join()) return;
    if (b == null && isTaskRoot()) { startActivities(new Intent[] { Intent.makeRestartActivityTask(new android.content.ComponentName(this, community.nymwallet.android.MainActivity.class)).putExtra("behind", behind()), new Intent(this, ChatActivity.class) }); finishAndRemoveTask(); return; }
    if (android.os.Build.VERSION.SDK_INT >= 31) getWindow().setHideOverlayWindows(true); // чужие окна поверх чата, как и поверх кошелька
    if (android.os.Build.VERSION.SDK_INT >= 33) setRecentsScreenshotEnabled(false); page =`);
s = one(s, 'page.attach(this);', 'if (k != null) page.key(k); page.attach(this);');
s = one(s, 'super.onStart(); if (Page.one', 'super.onStart(); if (page == null) return; if (!Pass.ok(this) && !page.only) { closed(); return; } if (Page.one');
s = one(s, 'protected void onStop() { if (Page.one', 'protected void onStop() { if (page != null && page.act == this && Page.one');
s = one(s, 'if (c != Page.CAM || page.cam', 'if (c != Page.CAM || page == null || page.cam');
s = one(s, 'Intent d) { page.result(c, r == RESULT_OK ? d : null); }', 'Intent d) { if (page != null) page.result(c, r == RESULT_OK ? d : null); }');
s = one(s, 'onBackPressed() { ', 'onBackPressed() { if (page == null) return; ');
s = one(s, 'protected void onDestroy() { if (Page.one', 'protected void onDestroy() { if (page != null && Page.one');
s = one(s, '  @Override protected void onStart()', `  /** Случайная метка в закрытом файле: кошелёк верит только ей, а не самому слову в команде, которую может прислать любое приложение. */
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
  @Override protected void onStart()`);
put(J + '/ChatActivity.java', head + s);
put(J + '/Pass.java', head + `package app.rhenym;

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
`);
put(J + '/Coins.java', head + `package app.rhenym;

import community.nymwallet.android.R;

import android.app.*;
import android.content.*;
import android.media.*;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.channels.FileLock;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.*;

/**
 * Звук, когда на счёт пришли NYM. Баланс проверяют оба процесса: кошелёк, пока он на экране, и чат, в том числе
 * в фоне. Последнюю сумму хранит общий файл, поэтому об одном поступлении звенит только тот, кто заметил его первым.
 */
public final class Coins {
  private static final String FILE = "coins.json", URL_ = "https://api.nymtech.net/cosmos/bank/v1beta1/balances/";
  private static final long DUST = 10000; // меньше 0,01 NYM не звенит: иначе телефон можно дёргать пустыми переводами
  private static ScheduledExecutorService timer; private static int turn;

  /** За каким счётом следить. Сумму по новому счёту сначала только запоминаем. */
  public static void watch(Context c, String address) {
    if (address == null || !address.matches("n1[02-9ac-hj-np-z]{38}")) return;
    store(c, address, null);
  }
  public interface Quiet { boolean now(); }
  /** seldom: окно скрыто, проверяем раз в три минуты вместо 45 секунд. */
  public static synchronized void start(Context c, Quiet seldom, Runnable came) {
    if (timer != null) return; Context app = c.getApplicationContext();
    timer = Executors.newSingleThreadScheduledExecutor(r -> { Thread t = new Thread(r, "coins"); t.setDaemon(true); return t; });
    timer.scheduleWithFixedDelay(() -> { try { if (turn++ % 4 != 0 && seldom.now()) return; long got = check(app); if (got > 0) { ring(app, got, !seldom.now()); if (came != null) came.run(); } } catch (Throwable e) { android.util.Log.w("Rhenym", "coins: " + e); } }, 5, 45, TimeUnit.SECONDS);
  }
  public static synchronized void stop() { if (timer != null) timer.shutdownNow(); timer = null; turn = 0; }

  private static long check(Context c) throws Exception {
    String[] was = store(c, null, null); if (was == null) return 0;
    // называемся обычным браузером: имя приложения серверу ни к чему
    HttpURLConnection h = (HttpURLConnection) new URL(URL_ + was[0]).openConnection(); h.setConnectTimeout(15000); h.setReadTimeout(15000); h.setInstanceFollowRedirects(false); h.setRequestProperty("Accept", "application/json"); h.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36");
    String text;
    try (InputStream in = h.getInputStream()) {
      if (h.getResponseCode() != 200) return 0; ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[4096];
      for (int n; (n = in.read(b)) > 0 && o.size() < 65536; ) o.write(b, 0, n); text = o.toString("UTF-8");
    } finally { h.disconnect(); }
    org.json.JSONArray all = new org.json.JSONObject(text).getJSONArray("balances"); long now = 0;
    for (int i = 0; i < all.length(); i++) if ("unym".equals(all.getJSONObject(i).getString("denom"))) now = Long.parseLong(all.getJSONObject(i).getString("amount"));
    was = store(c, was[0], now); return was == null || was[1].isEmpty() ? 0 : now - Long.parseLong(was[1]) >= DUST ? now - Long.parseLong(was[1]) : 0;
  }
  /** Читает и меняет файл под замком. Возвращает то, что было: адрес и сумму; null, если счёта ещё нет или он уже другой. */
  private static synchronized String[] store(Context c, String address, Long sum) {
    try (RandomAccessFile f = new RandomAccessFile(new File(c.getDataDir(), FILE), "rw"); FileLock lock = f.getChannel().lock()) {
      byte[] b = new byte[(int) Math.min(200, f.length())]; f.readFully(b); String[] was = new String(b, StandardCharsets.UTF_8).split(" ", 2); boolean any = was.length == 2 && !was[0].isEmpty();
      if (address != null && (sum == null ? !any || !was[0].equals(address) : any && was[0].equals(address))) { f.setLength(0); f.seek(0); f.write((address + " " + (sum == null ? "" : sum)).getBytes(StandardCharsets.UTF_8)); }
      return any && (address == null || was[0].equals(address)) ? was : null;
    } catch (IOException | RuntimeException e) { android.util.Log.w("Rhenym", "coins file: " + e); return null; }
  }
  private static void ring(Context c, long unym, boolean open) {
    NotificationManager m = c.getSystemService(NotificationManager.class); String title = Look.t(c, "На счёт поступили NYM");
    android.net.Uri sound = android.net.Uri.parse("android.resource://" + c.getPackageName() + "/" + R.raw.chat_s_coin); AudioAttributes how = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
    NotificationChannel n = new NotificationChannel("coins", Look.t(c, "Поступления NYM"), NotificationManager.IMPORTANCE_DEFAULT); n.setSound(sound, how); m.createNotificationChannel(n);
    if (!m.areNotificationsEnabled()) { if (open) { MediaPlayer p = MediaPlayer.create(c, R.raw.chat_s_coin, how, 0); if (p != null) { p.setOnCompletionListener(MediaPlayer::release); p.start(); } } return; }
    PendingIntent go = PendingIntent.getActivity(c, 4, new Intent(c, community.nymwallet.android.MainActivity.class).putExtra("route", "/balance").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    // на заблокированном экране суммы не видно. Два разных сборщика: один отдаёт одно и то же уведомление, и оно вложилось бы само в себя
    Notification hidden = new Notification.Builder(c, "coins").setSmallIcon(R.drawable.chat_st).setContentTitle(title).build();
    Notification.Builder b = new Notification.Builder(c, "coins").setSmallIcon(R.drawable.chat_st).setContentTitle(title).setAutoCancel(true).setContentIntent(go);
    String sum = java.math.BigDecimal.valueOf(unym, 6).stripTrailingZeros().toPlainString();
    m.notify(4, b.setContentText("+" + sum + " NYM").setVisibility(Notification.VISIBILITY_PRIVATE).setPublicVersion(hidden).build());
  }
}
`);
console.log('чат перенесён');
