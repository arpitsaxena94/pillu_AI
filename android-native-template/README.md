# Pillu AI Android reminders

The Android-native reminder implementation is generated into Capacitor's Android project during the APK build. It adds exact local alarms, optional Hindi Text-to-Speech, a selected audio-file ringtone, cancellation, daily/weekly recurrence, and alarm restoration after device reboot.

## Build APK on GitHub

1. Open the repository's **Actions** tab.
2. Select **Build Pillu Android APK**.
3. Choose **Run workflow** on branch feature/android-native-reminders.
4. When the workflow succeeds, open its run and download the Pillu-AI-debug-APK artifact.
5. Install the APK on the Android phone. Grant notification permission and allow exact alarms when Android asks.

The workflow also runs automatically when relevant files are pushed to this feature branch.

## Build locally on Windows PowerShell

    cd frontend
    npm ci
    npm run build
    npx cap add android

Copy the four Java files from android-native-template into frontend/android/app/src/main/java/com/pillu/ai/. Register PilluReminderPlugin in MainActivity.java and merge the permissions, receiver and service declarations from AndroidManifest-additions.xml into AndroidManifest.xml.

Then:

    cd android
    .\gradlew.bat assembleDebug

APK output: frontend/android/app/build/outputs/apk/debug/app-debug.apk.

## Important platform notes

- Android local alarms can fire without the app being open, once scheduled and permitted by Android.
- Daily and weekly native alarms reschedule after each delivery. Reboot restoration uses the Android BOOT_COMPLETED broadcast.
- Custom ringtone selection uses the Android system file picker and retains URI permission where the provider supports it.
- Hindi voice depends on a Hindi Text-to-Speech voice being installed on the device.
- Web Push is separate and still needs HTTPS, notification permission and VAPID keys.
- Exact-alarm availability and background execution vary by Android version and device battery settings. Test on the target phone before relying on critical reminders.
