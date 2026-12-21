package com.pillu.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.pillu.model.PushSubscription;
import com.pillu.model.Reminder;
import com.pillu.model.CalendarEvent;
import com.pillu.model.Task;
import com.pillu.model.PlannerNote;
import com.pillu.model.CompanionProfile;
import com.pillu.repo.CalendarEventRepository;
import com.pillu.repo.TaskRepository;
import com.pillu.repo.PlannerNoteRepository;
import com.pillu.repo.PushSubscriptionRepository;
import com.pillu.repo.ReminderRepository;
import com.pillu.repo.CompanionRepository;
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
    private final CalendarEventRepository events;
    private final TaskRepository tasks;
    private final PlannerNoteRepository notes;
    private final CompanionRepository companions;
    private final ObjectMapper mapper = new ObjectMapper();

    public WebPushService(PushSubscriptionRepository subscriptions, ReminderRepository reminders, CalendarEventRepository events, TaskRepository tasks, PlannerNoteRepository notes, CompanionRepository companions) {
        this.subscriptions = subscriptions; this.reminders = reminders; this.events = events; this.tasks = tasks; this.notes = notes; this.companions = companions;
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
            CompanionProfile companion = activeCompanion();
            String icon = companion != null && companion.getImageUrl() != null && !companion.getImageUrl().isBlank()
                ? companion.getImageUrl() : "/pillu-192.png";
            String payload = mapper.writeValueAsString(Map.of(
                "title", title, "body", body, "tag", tag, "url", "/", "voiceMessage", body, "icon", icon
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
            CompanionProfile companion = activeCompanion();
            if (companion != null) reminderBody = companionMessage(reminderBody);
            String reminderTitle = companion == null ? "Pillu AI reminder 🐾" : companion.getName() + " · Reminder 🔔";
            Map<String, Object> result = sendToAll(reminderTitle, reminderBody, "reminder-" + reminder.getId());
            if (Boolean.TRUE.equals(result.get("configured")) && ((Number) result.get("delivered")).intValue() > 0) {
                reminder.setLastTriggeredAt(reminder.getRemindAt());
                String repeat = reminder.getRepeatType() == null ? "NONE" : reminder.getRepeatType().toUpperCase(Locale.ROOT);
                if ("FIVE_MINUTES".equals(repeat) || "HOURLY".equals(repeat) || "DAILY".equals(repeat) || "WEEKLY".equals(repeat)) {
                    Duration interval = "FIVE_MINUTES".equals(repeat) ? Duration.ofMinutes(5) : ("HOURLY".equals(repeat) ? Duration.ofHours(1) : ("DAILY".equals(repeat) ? Duration.ofDays(1) : Duration.ofDays(7)));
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


    /**
     * Deliver due planner items through Web Push even when the PWA/browser is closed.
     * Tasks notify at 09:00 IST on their due date; events at their start time;
     * notes at the optional reminderAt selected by the user.
     */
    @Scheduled(fixedDelay = 30000)
    public void deliverDuePlannerItems() {
        if (!configured() || subscriptions.count() == 0) return;
        Instant now = Instant.now();
        Instant staleBefore = now.minus(Duration.ofHours(24));
        ZoneId zone = ZoneId.of("Asia/Kolkata");
        for (CalendarEvent event : events.findAll()) {
            if (event.isNotified() || event.getStartsAt() == null) continue;
            Instant due = event.getStartsAt();
            if (due.isAfter(now)) continue;
            if (due.isBefore(staleBefore)) { event.setNotified(true); events.save(event); continue; }
            Map<String,Object> sent = sendToAll(companionTitle("Calendar event 📅"), companionMessage("Tumhara event ‘" + event.getTitle() + "’ shuru ho raha hai."), "event-" + event.getId());
            if (delivered(sent)) { event.setNotified(true); events.save(event); }
        }
        for (Task task : tasks.findAll()) {
            if (task.isNotified() || task.isCompleted() || task.getDueDate() == null) continue;
            Instant due = task.getDueDate().atTime(9,0).atZone(zone).toInstant();
            if (due.isAfter(now)) continue;
            if (due.isBefore(staleBefore)) { task.setNotified(true); tasks.save(task); continue; }
            Map<String,Object> sent = sendToAll(companionTitle("Task due ✅"), companionMessage("Tumhara task ‘" + task.getTitle() + "’ aaj due hai. Chalo, ise complete karte hain!"), "task-" + task.getId());
            if (delivered(sent)) { task.setNotified(true); tasks.save(task); }
        }
        for (PlannerNote note : notes.findAll()) {
            if (note.isNotified() || note.getReminderAt() == null) continue;
            Instant due = note.getReminderAt();
            if (due.isAfter(now)) continue;
            if (due.isBefore(staleBefore)) { note.setNotified(true); notes.save(note); continue; }
            Map<String,Object> sent = sendToAll(companionTitle("Note reminder 📝"), companionMessage("Tumhari note yaad dilane aayi hoon: " + note.getTitle()), "note-" + note.getId());
            if (delivered(sent)) { note.setNotified(true); notes.save(note); }
        }
    }

    private boolean delivered(Map<String,Object> result) {
        return Boolean.TRUE.equals(result.get("configured"))
            && result.get("delivered") instanceof Number n && n.intValue() > 0;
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
        if (greeting != null) {
            CompanionProfile companion = activeCompanion();
            String title = companion == null ? "Pillu AI 🐾" : companion.getName() + " 💫";
            String greetingMessage = switch (hour) {
                case 8 -> "Good morning, Arpit! Utho, aaj ek naya din tumhara intezar kar raha hai. ☀️";
                case 12 -> "Arpit, thoda break le lo aur paani pi lena. 🌸";
                case 17 -> "Arpit, aaj ka din kaisa raha? Main sunne ke liye yahin hoon. 🌆";
                default -> "Ab rest karo, Arpit. Kal phir milenge. Good night. 🌙";
            };
            String body = companion == null ? greeting : companionMessage(greetingMessage);
            sendToAll(title, body, "greeting-" + now.toLocalDate() + "-" + hour);
        }
    }

    private CompanionProfile activeCompanion() { return companions.findById(1L).orElse(null); }
    private String companionTitle(String fallback) { CompanionProfile c = activeCompanion(); return c == null ? "Pillu AI · " + fallback : c.getName() + " · " + fallback; }
    private String companionMessage(String message) {
        CompanionProfile c = activeCompanion();
        if (c == null) return message;
        String personality = (c.getPersonality() + " " + c.getTraits() + " " + c.getQuirks()).toLowerCase(Locale.ROOT);
        String tone = personality.contains("tsundere") || personality.contains("sarcastic")
            ? "Hmph, " + message
            : personality.contains("playful") || personality.contains("cheerful") || personality.contains("energetic")
                ? "Chalo chalo! " + message
                : personality.contains("calm") || personality.contains("wise") || personality.contains("mysterious")
                    ? "Aaram se, " + message
                    : personality.contains("caring") || personality.contains("gentle") || personality.contains("kind")
                        ? "Apna khayal rakhna — " + message
                        : message;
        return c.getName() + ": " + tone;
    }

    public Map<String, Object> sendTest() {
        return sendToAll("Pillu AI test notification 🐾", "Arpit, background push notification successfully reach hui!", "pillu-test-" + System.currentTimeMillis());
    }
}
