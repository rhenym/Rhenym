// Перенесено из Rhenym скриптом tools/to-wallet.mjs, правьте там
package app.rhenym;

import community.nymwallet.android.R;

import android.app.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.os.*;

/** Держит процесс и страницу живыми, когда окно свёрнуто или закрыто: без этого Android останавливает связь с нодой. */
public class StayService extends Service {
  public static boolean bare; // проверочная сборка со своими окнами
  static volatile boolean on; private PowerManager.WakeLock lock;
  static void start(Context c) { try { c.startForegroundService(new Intent(c, StayService.class)); } catch (RuntimeException ignored) {} }
  static void stop(Context c) { on = false; c.stopService(new Intent(c, StayService.class)); }
  static void note(Context c, String sound, int id, String text, boolean quiet) {
    channels(c);
    try { c.getSystemService(NotificationManager.class).notify(id, new Notification.Builder(c, sound(c, sound)).setOnlyAlertOnce(quiet).setSmallIcon(R.drawable.chat_st).setContentTitle("Rhenym").setContentText(Look.t(c, text)).setAutoCancel(true).setContentIntent(open(c)).build()); } catch (RuntimeException ignored) {}
  }
  static PendingIntent open(Context c) { return PendingIntent.getActivity(c, 0, new Intent(c, ChatActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT), PendingIntent.FLAG_IMMUTABLE); }
  static void channels(Context c) {
    NotificationManager m = c.getSystemService(NotificationManager.class);
    NotificationChannel a = new NotificationChannel("stay", Look.t(c, "Связь с Nym"), NotificationManager.IMPORTANCE_LOW); a.setShowBadge(false); m.createNotificationChannel(a);
    m.deleteNotificationChannel("msg");
  }
  static int raw(String s) { switch (s) { case "bit": return R.raw.chat_s_bit; case "level": return R.raw.chat_s_level; case "disc": return R.raw.chat_s_disc; case "crystal": return R.raw.chat_s_crystal; default: return 0; } }
  /** Звук канала после создания изменить нельзя, поэтому у каждого звука свой канал, а прежний удаляем. */
  static String sound(Context c, String s) {
    NotificationManager m = c.getSystemService(NotificationManager.class); String id = "msg-" + s; int r = raw(s);
    if (m.getNotificationChannel(id) == null) {
      for (NotificationChannel x : m.getNotificationChannels()) if (x.getId().startsWith("msg-")) m.deleteNotificationChannel(x.getId());
      NotificationChannel x = new NotificationChannel(id, Look.t(c, "Сообщения"), NotificationManager.IMPORTANCE_DEFAULT);
      if ("none".equals(s)) x.setSound(null, null); else if (r != 0) x.setSound(android.net.Uri.parse("android.resource://" + c.getPackageName() + "/" + r), new android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_NOTIFICATION).setContentType(android.media.AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
      m.createNotificationChannel(x);
    }
    return id;
  }
  @Override public IBinder onBind(Intent i) { return null; }
  @Override public int onStartCommand(Intent i, int f, int id) {
    channels(this);
    Notification n = new Notification.Builder(this, "stay").setSmallIcon(R.drawable.chat_st).setContentTitle(Look.t(this, "Rhenym на связи")).setContentText(Look.t(this, "Сообщения приходят через Nym")).setOngoing(true).setContentIntent(open(this)).build();
    try { if (Build.VERSION.SDK_INT >= 34) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_REMOTE_MESSAGING); else startForeground(1, n); } catch (RuntimeException e) { on = false; stopSelf(); return START_NOT_STICKY; }
    on = true;
    if (lock == null) { lock = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "rhenym:stay"); lock.acquire(); }
    if (!bare) Page.get(this).hide(); // после перезагрузки или перезапуска службы страницы ещё нет
    return START_STICKY;
  }
  @Override public void onDestroy() { on = false; if (lock != null && lock.isHeld()) lock.release(); super.onDestroy(); }
}
