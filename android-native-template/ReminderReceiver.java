package com.pillu.ai;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

public class ReminderReceiver extends BroadcastReceiver {
  @Override public void onReceive(Context context, Intent intent) {
    Intent service = new Intent(context, ReminderVoiceService.class);
    service.putExtra("title", intent.getStringExtra("title"));
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(service);
    else context.startService(service);
  }
}
