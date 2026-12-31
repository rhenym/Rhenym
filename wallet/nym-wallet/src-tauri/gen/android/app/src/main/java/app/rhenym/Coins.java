// Перенесено из Rhenym скриптом tools/to-wallet.mjs, правьте там
package app.rhenym;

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
