package com.pillu.ai;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "PilluReminder")
public class PilluReminderPlugin extends Plugin {
  @PluginMethod
  public void schedule(PluginCall call) {
    String title = call.getString("title", "Pillu reminder");
    Long at = call.getLong("at");
    if (at == null || at <= System.currentTimeMillis()) {
      call.reject("Reminder time must be in the future"); return;
    }
    Context c = getContext();
    Intent intent = new Intent(c, ReminderReceiver.class);
    intent.putExtra("title", title);
    int request = (int)(at ^ (at >>> 32));
    PendingIntent pi = PendingIntent.getBroadcast(c, request, intent,
      PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    AlarmManager am = (AlarmManager)c.getSystemService(Context.ALARM_SERVICE);
    if (Build.VERSION.SDK_INT >= 23) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
    else am.setExact(AlarmManager.RTC_WAKEUP, at, pi);
    JSObject ret = new JSObject(); ret.put("scheduled", true); ret.put("at", at);
    call.resolve(ret);
  }
}
