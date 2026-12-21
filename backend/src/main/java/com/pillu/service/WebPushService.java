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
import org.bouncycastle.jce.provider.BouncyCastleProvider;

import java.security.Security;

import java.time.*;
import java.util.*;

@Service
public class WebPushService {
    static {
        // web-push 5.1.1 expects the Bouncy Castle provider to be registered as "BC".
        if (Security.getProvider(BouncyCastleProvider.PROVIDER_NAME) == null) {
            Security.addProvider(new BouncyCastleProvider());
        }
    }
    @Value("${app.push.public-key:}") private String publicKey;
    @Value("${app.push.private-key:}") private String privateKey;
    @Value("${app.push.subject:mailto:admin@example.com}") private String subject;
    private final PushSubscriptionRepository subscriptions;
    private final ReminderRepository reminders;
    private final ObjectMapper mapper = new ObjectMapper();

    public WebPushService(PushSubscriptionRepository subscriptions, ReminderRepository reminders) {
        this.subscriptions = subscriptions;
        this.reminders = reminders;
    }

    public boolean configured() {
        return publicKey != null && !publicKey.isBlank()
            && privateKey != null && !privateKey.isBlank()
            && subject != null && !subject.isBlank();
    }

    public String publicKey() { return publicKey == null ? "" : publicKey; }

    public Map<String, Object> status() {
        return Map.of("configured", configured(), "subscriptions", subscriptions.count());
    }

    public Map<String, Object> sendToAll(String title, String body, String tag) {
        int attempted = 0, delivered = 0, failed = 0, removed = 0;
        if (!configured()) return Map.of("configured", false, "attempted", 0, "delivered", 0, "failed", 0);
        try {
            PushService push = new PushService(publicKey, privateKey, subject);
            String payload = mapper.writeValueAsString(Map.of(
                "title", title, "body", body, "tag", tag, "url", "/"
            ));
            for (PushSubscription sub : subscriptions.findAll()) {
                attempted++;
                try {
                    push.send(new Notification(sub.getEndpoint(), sub.getP256dh(), sub.getAuth(), payload));
                    delivered++;
                } catch (Exception ex) {
                    failed++;
                    String message = String.valueOf(ex.getMessage());
                    if (message.contains("404") || message.contains("410")) {
                        subscriptions.delete(sub);
                        removed++;
                    }
                    System.err.println("Pillu push delivery failed: " + message);
                }
            }
        } catch (Exception ex) {
            System.err.println("Pillu push sender unavailable: " + ex.getMessage());
            failed++;
        }
        return Map.of("configured", true, "attempted", attempted, "delivered", delivered, "failed", failed, "removed", removed);
    }

    @Scheduled(fixedDelay = 30000)
    public void deliverDueReminders() {
        if (!configured() || subscriptions.count() == 0) return;
        List<Reminder> due = reminders.findByEnabledTrueAndNotifiedFalseAndCompletedFalseAndRemindAtLessThanEqual(Instant.now());
        for (Reminder reminder : due) {
            String reminderBody = reminder.getVoiceMessage() == null || reminder.getVoiceMessage().isBlank() ? reminder.getTitle() : reminder.getVoiceMessage();
            Map<String, Object> result = sendToAll("Pillu AI reminder 🐾", reminderBody, "reminder-" + reminder.getId());
            if (Boolean.TRUE.equals(result.get("configured")) && ((Number) result.get("delivered")).intValue() > 0) {
                String repeat = reminder.getRepeatType() == null ? "NONE" : reminder.getRepeatType().toUpperCase(Locale.ROOT);
                if ("HOURLY".equals(repeat) || "DAILY".equals(repeat) || "WEEKLY".equals(repeat)) {
                    Duration interval = "HOURLY".equals(repeat) ? Duration.ofHours(1) : ("DAILY".equals(repeat) ? Duration.ofDays(1) : Duration.ofDays(7));
                    Instant next = reminder.getRemindAt().plus(interval);
                    Instant now = Instant.now();
                    while (!next.isAfter(now)) next = next.plus(interval);
                    reminder.setRemindAt(next);
                    reminder.setNotified(false);
                } else {
                    reminder.setNotified(true);
                }
                reminders.save(reminder);
            }
        }
    }

    @Scheduled(cron = "0 0 8,12,17,21 * * *", zone = "${app.push.time-zone:Asia/Kolkata}")
    public void sendDailyGreetings() {
        if (!configured() || subscriptions.count() == 0) return;
        ZonedDateTime now = ZonedDateTime.now(ZoneId.of("Asia/Kolkata"));
        int hour = now.getHour();
        String greeting = switch (hour) {
            case 8 -> "Good Morning! Uth jao, aaj ka din productive banate hain. ☀️";
            case 12 -> "Good Afternoon! Thoda break lo aur apna din enjoy karo. 🌸";
            case 17 -> "Good Evening! Aaj ka din kaisa raha? 🐾";
            case 21 -> "Good Night! Aaj ke liye itna kaafi hai. Sweet dreams. 🌙";
            default -> null;
        };
        if (greeting != null) sendToAll("Pillu AI 🐾", greeting, "greeting-" + now.toLocalDate() + "-" + hour);
    }

    public Map<String, Object> sendTest() {
        return sendToAll("Pillu AI test notification 🐾", "Arpit, background push notification successfully reach hui!", "pillu-test-" + System.currentTimeMillis());
    }
}
