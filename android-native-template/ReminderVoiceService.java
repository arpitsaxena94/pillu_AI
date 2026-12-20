package com.pillu.ai;

import android.app.*;
import android.content.Intent;
import android.os.Build;
import android.os.IBinder;
import android.speech.tts.TextToSpeech;
import java.util.Locale;

public class ReminderVoiceService extends Service {
  private TextToSpeech tts;
  private static final String CHANNEL = "pillu_voice_reminders";
  @Override public void onCreate() {
    super.onCreate();
    if (Build.VERSION.SDK_INT >= 26) {
      NotificationChannel ch = new NotificationChannel(CHANNEL, "Pillu voice reminders", NotificationManager.IMPORTANCE_LOW);
      ch.setSound(null, null); ch.enableVibration(false);
      ((NotificationManager)getSystemService(NOTIFICATION_SERVICE)).createNotificationChannel(ch);
    }
  }
  @Override public int onStartCommand(Intent intent, int flags, int startId) {
    String title = intent == null ? "Aapka reminder aa gaya hai." : intent.getStringExtra("title");
    if (title == null) title = "Aapka reminder aa gaya hai.";
    Notification n = new Notification.Builder(this, CHANNEL)
      .setContentTitle("Pillu AI").setContentText(title).setSmallIcon(getApplicationInfo().icon)
      .setOngoing(true).build();
    startForeground(7301, n);
    final String spoken = "Hello! Aapka reminder hai. " + title;
    tts = new TextToSpeech(getApplicationContext(), status -> {
      if (status == TextToSpeech.SUCCESS) {
        tts.setLanguage(new Locale("hi", "IN"));
        tts.setSpeechRate(0.94f);
        if (Build.VERSION.SDK_INT >= 21) tts.speak(spoken, TextToSpeech.QUEUE_FLUSH, null, "pillu-reminder");
        else tts.speak(spoken, TextToSpeech.QUEUE_FLUSH, null);
      }
      new android.os.Handler(getMainLooper()).postDelayed(() -> {
        if (tts != null) { tts.stop(); tts.shutdown(); tts = null; }
        stopForeground(true); stopSelf(startId);
      }, 12000);
    });
    return START_NOT_STICKY;
  }
  @Override public void onDestroy() { if (tts != null) { tts.stop(); tts.shutdown(); } super.onDestroy(); }
  @Override public IBinder onBind(Intent intent) { return null; }
}
