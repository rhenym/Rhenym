package app.rhenym;

import android.content.*;

/** Поднимает связь после перезагрузки телефона и после обновления приложения. */
public class BootReceiver extends BroadcastReceiver {
  @Override public void onReceive(Context c, Intent i) {
    String a = i.getAction(); if (!Intent.ACTION_BOOT_COMPLETED.equals(a) && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) return;
    if (Page.prefs(c).getBoolean("stay", false)) StayService.start(c);
  }
}
