# Pillu AI Android APK — Redmi Note 10

This update adds a Capacitor Android wrapper and a native local-reminder voice module.
The existing React PWA, Spring Boot backend, PostgreSQL setup and Render Docker deployment are retained.

## What this implementation does
- When a reminder is created from the Android APK, the frontend also schedules an Android exact alarm.
- When that alarm fires, Android starts a foreground service and uses the device's installed Hindi Text-to-Speech voice to speak the reminder.
- The voice reminder notification channel is silent (no notification ringtone).
- The same reminder continues to be saved to the existing backend.

## Important limits
- This native speech path is for reminders scheduled from the installed APK. Existing server Web Push notifications from the PWA are still visual notifications; this change does not convert incoming Web Push into native spoken alerts.
- Reminders created on another device or directly on the server are not automatically mirrored into Android AlarmManager.
- Android force-stop, disabled autostart, revoked exact-alarm permission, battery restrictions, reboot restoration and some MIUI/Android vendor policies can prevent delivery. Do not force-stop Pillu.
- This is source code, not a signed APK. Android SDK/Android Studio and a signing key are required to build an installable APK. Build was not run in this environment.

## Build Android project
From `frontend/`:

```bash
npm install
npm run build
npx cap add android
```

Copy the three Java files in `../android-native-template/` into:
`frontend/android/app/src/main/java/com/pillu/ai/`

Merge the declarations in `AndroidManifest-additions.xml` into:
`frontend/android/app/src/main/AndroidManifest.xml`

Register `PilluReminderPlugin` in the generated `MainActivity.java` using
`MainActivity-registration.java.txt` (add the import and `registerPlugin(...)` before `super.onCreate`).

Then run:

```bash
npx cap sync android
npx cap open android
```

In Android Studio, allow Gradle sync, choose Build > Build Bundle(s) / APK(s) > Build APK(s).
The debug APK is normally generated under:
`android/app/build/outputs/apk/debug/app-debug.apk`

## Redmi Note 10 setup
After installing:
1. Allow notifications when asked.
2. Allow Alarms & reminders / exact alarms if Android asks.
3. Settings > Apps > Manage apps > Pillu AI > Autostart: enable (if available).
4. App battery saver: No restrictions.
5. Keep Pillu out of the MIUI cleaner/lock-task restrictions. Lock it in Recents if the option exists.
6. Ensure a Hindi voice is installed in Android Text-to-Speech settings. The device may use the default Hindi voice; a specifically female voice depends on the installed TTS engine and voice packs.

## Verify
Create a reminder 2–3 minutes ahead while using the installed APK, then leave the app. Do not force-stop it. The phone should show a silent Pillu notification and speak the reminder. Test with the phone unlocked first.
