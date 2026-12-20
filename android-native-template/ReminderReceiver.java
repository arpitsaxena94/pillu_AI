package com.pillu.ai;
import android.content.*;import android.os.Build;import android.app.*;import org.json.*;
public class ReminderReceiver extends BroadcastReceiver{
 @Override public void onReceive(Context c,Intent in){if(Intent.ACTION_BOOT_COMPLETED.equals(in.getAction())){ReminderAlarmStore.restore(c);return;}String id=in.getStringExtra("id");Intent s=new Intent(c,ReminderVoiceService.class);s.putExtras(in);if(Build.VERSION.SDK_INT>=26)c.startForegroundService(s);else c.startService(s);if(id!=null)ReminderAlarmStore.remove(c,id);}
}