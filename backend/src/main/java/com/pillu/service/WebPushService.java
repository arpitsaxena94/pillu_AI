package com.pillu.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.pillu.model.PushSubscription;
import com.pillu.model.Reminder;
import com.pillu.repo.PushSubscriptionRepository;
import com.pillu.repo.ReminderRepository;
import nl.martijndwars.webpush.Notification;
import nl.martijndwars.webpush.PushService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.*;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class WebPushService {
    @Value("${app.push.public-key:}") private String publicKey;
    @Value("${app.push.private-key:}") private String privateKey;
    @Value("${app.push.subject:mailto:admin@example.com}") private String subject;
    private final PushSubscriptionRepository subscriptions;
    private final ReminderRepository reminders;
    private final ObjectMapper mapper = new ObjectMapper();
    private final Set<String> greetingSent = ConcurrentHashMap.newKeySet();

    public WebPushService(PushSubscriptionRepository subscriptions, ReminderRepository reminders) {
        this.subscriptions = subscriptions;
        this.reminders = reminders;
    }

    private boolean configured() {
        return publicKey != null && !publicKey.isBlank()
            && privateKey != null && !privateKey.isBlank();
    }

    public void sendToAll(String title, String body, String tag) {
        if (!configured()) return;
        try {
            PushService push = new PushService(publicKey, privateKey, subject);
            String payload = mapper.writeValueAsString(Map.of(
                "title", title, "body", body, "tag", tag, "url", "/"
            ));
            for (PushSubscription sub : subscriptions.findAll()) {
                try {
                    push.send(new Notification(sub.getEndpoint(), sub.getP256dh(), sub.getAuth(), payload));
                } catch (Exception ex) {
                    // One expired subscription must not prevent delivery to other devices.
                    System.err.println("Pillu push delivery failed: " + ex.getMessage());
                }
            }
        } catch (Exception ex) {
            System.err.println("Pillu push sender unavailable: " + ex.getMessage());
        }
    }

    @Scheduled(fixedDelay = 30000)
    public void deliverDueReminders() {
        if (!configured()) return;
        List<Reminder> due = reminders.findByNotifiedFalseAndCompletedFalseAndRemindAtLessThanEqual(Instant.now());
        for (Reminder reminder : due) {
            sendToAll("Pillu AI reminder 🐾", reminder.getTitle(), "reminder-" + reminder.getId());
            reminder.setNotified(true);
        }
        if (!due.isEmpty()) reminders.saveAll(due);
    }

    @Scheduled(cron = "0 * * * * *", zone = "${app.push.time-zone:Asia/Kolkata}")
    public void sendDailyGreetings() {
        if (!configured()) return;
        ZonedDateTime now = ZonedDateTime.now(ZoneId.of("Asia/Kolkata"));
        int hour = now.getHour();
        String key;
        String greeting;
        if (hour == 8) { key = "morning"; greeting = "Good Morning! Uth jao, aaj ka din productive banate hain. ☀️"; }
        else if (hour == 12) { key = "afternoon"; greeting = "Good Afternoon! Thoda break lo aur apna din enjoy karo. 🌸"; }
        else if (hour == 17) { key = "evening"; greeting = "Good Evening! Aaj ka din kaisa raha? 🐾"; }
        else if (hour == 21) { key = "night"; greeting = "Good Night! Aaj ke liye itna kaafi hai. Sweet dreams. 🌙"; }
        else return;

        String dayKey = now.toLocalDate() + "-" + key;
        if (now.getMinute() != 0 || !greetingSent.add(dayKey)) return;
        sendToAll("Pillu AI 🐾", greeting, "greeting-" + dayKey);
        // Keep this process-local de-duplication set small.
        greetingSent.removeIf(old -> !old.startsWith(now.toLocalDate().toString()));
    }
}
