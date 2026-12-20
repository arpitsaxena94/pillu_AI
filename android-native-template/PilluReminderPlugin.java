package com.pillu.ai;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.OpenableColumns;
import android.content.ContentResolver;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;
import org.json.JSONObject;

@CapacitorPlugin(name = "PilluReminder")
public class PilluReminderPlugin extends Plugin {
  @PluginMethod public void schedule(PluginCall call) {
    String id=call.getString("id",String.valueOf(System.currentTimeMillis()));
    String title=call.getString("title","Pillu reminder");
    Long at=call.getLong("at");
    if(at==null || at<=System.currentTimeMillis()){call.reject("Reminder time must be in the future");return;}
    JSONObject item=new JSONObject();
    try {
      item.put("id",id); item.put("title",title); item.put("at",at);
      item.put("voiceMessage",call.getString("voiceMessage",""));
      item.put("voiceEnabled",call.getBoolean("voiceEnabled",true));
      item.put("soundEnabled",call.getBoolean("soundEnabled",true));
      item.put("soundUri",call.getString("soundUri",""));
      ReminderAlarmStore.save(getContext(),item);
      ReminderAlarmStore.schedule(getContext(),item);
      JSObject out=new JSObject();out.put("scheduled",true);out.put("id",id);out.put("at",at);call.resolve(out);
    } catch(Exception e){call.reject("Unable to schedule reminder",e);}
  }

  @PluginMethod public void cancel(PluginCall call) {
    String id=call.getString("id");
    if(id==null){call.reject("Reminder id required");return;}
    ReminderAlarmStore.cancel(getContext(),id);
    ReminderAlarmStore.remove(getContext(),id);
    JSObject out=new JSObject();out.put("cancelled",true);call.resolve(out);
  }

  @PluginMethod public void pickRingtone(PluginCall call) {
    Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT);
    intent.addCategory(Intent.CATEGORY_OPENABLE);
    intent.setType("audio/*");
    startActivityForResult(call,intent,"handleRingtonePicked");
  }

  @ActivityCallback private void handleRingtonePicked(PluginCall call, ActivityResult result) {
    if(call==null)return;
    if(result.getResultCode()!=android.app.Activity.RESULT_OK || result.getData()==null){call.reject("Ringtone selection cancelled");return;}
    Uri uri=result.getData().getData();
    if(uri==null){call.reject("No audio file selected");return;}
    try {
      getContext().getContentResolver().takePersistableUriPermission(uri,Intent.FLAG_GRANT_READ_URI_PERMISSION);
    } catch(Exception ignored) {}
    JSObject out=new JSObject();out.put("uri",uri.toString());out.put("name",getDisplayName(uri));call.resolve(out);
  }

  @PluginMethod public void test(PluginCall call) {
    Intent service=new Intent(getContext(),ReminderVoiceService.class);
    service.putExtra("title",call.getString("title","Pillu AI notification test"));
    service.putExtra("voiceMessage",call.getString("voiceMessage","Hello! Main Pillu hoon. Ye notification test hai."));
    service.putExtra("voiceEnabled",call.getBoolean("voiceEnabled",true));
    service.putExtra("soundEnabled",call.getBoolean("soundEnabled",true));
    service.putExtra("soundUri",call.getString("soundUri",""));
    if(Build.VERSION.SDK_INT>=Build.VERSION_CODES.O)getContext().startForegroundService(service);else getContext().startService(service);
    JSObject out=new JSObject();out.put("started",true);call.resolve(out);
  }

  private String getDisplayName(Uri uri){
    try(CursorWrapper c=new CursorWrapper(getContext().getContentResolver(),uri)){return c.name();}
    catch(Exception e){return "Custom ringtone";}
  }
  private static class CursorWrapper implements AutoCloseable {
    android.database.Cursor cursor; String name="Custom ringtone";
    CursorWrapper(ContentResolver resolver,Uri uri){cursor=resolver.query(uri,null,null,null,null);if(cursor!=null&&cursor.moveToFirst()){int i=cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);if(i>=0)name=cursor.getString(i);}}
    String name(){return name;} public void close(){if(cursor!=null)cursor.close();}
  }
}