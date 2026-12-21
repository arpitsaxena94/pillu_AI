package com.pillu.seed;

import com.pillu.model.CalendarEvent;
import com.pillu.model.PlannerNote;
import com.pillu.model.Reminder;
import com.pillu.model.Task;
import com.pillu.repo.CalendarEventRepository;
import com.pillu.repo.PlannerNoteRepository;
import com.pillu.repo.ReminderRepository;
import com.pillu.repo.TaskRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.time.*;
import java.util.List;
import java.util.Set;
import java.util.HashSet;

/**
 * Adds a one-time, idempotent starter dataset to the single-user planner.
 * Demo tasks/notes/reminders are clearly labelled so they can be removed safely.
 */
@Component
public class PlannerDemoDataSeeder implements CommandLineRunner {
    private static final ZoneId APP_ZONE = ZoneId.of("Asia/Kolkata");
    private final CalendarEventRepository events;
    private final PlannerNoteRepository notes;
    private final TaskRepository tasks;
    private final ReminderRepository reminders;

    public PlannerDemoDataSeeder(CalendarEventRepository events, PlannerNoteRepository notes,
                                 TaskRepository tasks, ReminderRepository reminders) {
        this.events = events;
        this.notes = notes;
        this.tasks = tasks;
        this.reminders = reminders;
    }

    @Override
    public void run(String... args) {
        removeFictionalFestivalFillers();
        seedFestivals2027();
        seedNotes();
        seedTasks();
        seedReminders();
    }

    /**
     * Removes the old fictional daily filler events. Only named calendar events
     * and real-world observances should occupy the festival calendar.
     */
    private void removeFictionalFestivalFillers() {
        List<CalendarEvent> oldFillers = events.findAll().stream()
            .filter(e -> e.getTitle() != null && e.getTitle().startsWith("DEMO FICTIONAL —")
                || e.getCategory() != null && e.getCategory().equalsIgnoreCase("Fictional Demo Festival"))
            .toList();
        if (!oldFillers.isEmpty()) events.deleteAll(oldFillers);
    }

    private void seedFestivals2027() {
        List<Festival> festivals = List.of(
            f("New Year's Day", "2027-01-01", "Global", "New year celebration observed in many countries."),
            f("Epiphany / Three Kings' Day", "2027-01-06", "Christian", "Observed in many Christian communities, especially in Europe and Latin America."),
            f("Makar Sankranti", "2027-01-14", "India", "Harvest and solar-transition festival; regional observances may span adjacent days."),
            f("Pongal", "2027-01-15", "India · Tamil Nadu", "Tamil harvest festival, commonly celebrated over several days."),
            f("Republic Day (India)", "2027-01-26", "India", "Indian national day."),
            f("Lunar New Year / Chinese New Year", "2027-02-06", "East Asia", "Lunar New Year; dates and public holidays vary by country and community."),
            f("Mardi Gras / Shrove Tuesday", "2027-02-09", "Global", "Carnival season finale in many Christian traditions; prominent in New Orleans and parts of Europe."),
            f("Valentine's Day", "2027-02-14", "Global", "Cultural celebration of love and affection."),
            f("Maha Shivaratri", "2027-03-06", "India", "Hindu festival dedicated to Lord Shiva; regional Panchang observance can vary."),
            f("International Women's Day", "2027-03-08", "Global", "International day recognizing women's achievements and rights."),
            f("Eid al-Fitr (expected)", "2027-03-10", "Global · Islamic", "Tentative date based on published 2027 calendars; final date depends on local moon sighting."),
            f("St. Patrick's Day", "2027-03-17", "Ireland · Global", "Irish cultural and religious celebration observed worldwide."),
            f("Nowruz / Persian New Year", "2027-03-21", "West & Central Asia", "Spring equinox new year celebrated across several countries and communities."),
            f("Holi", "2027-03-23", "India · Nepal", "Festival of colours; date follows regional Hindu calendars."),
            f("Good Friday", "2027-03-26", "Global · Christian", "Christian observance; public-holiday status varies by country."),
            f("Easter Sunday", "2027-03-28", "Global · Christian", "Christian celebration; some Eastern churches observe a different date."),
            f("Ugadi / Telugu and Kannada New Year", "2027-04-07", "India", "Regional lunisolar new year; local Panchang dates can vary."),
            f("Songkran / Thai New Year", "2027-04-13", "Thailand", "Traditional Thai New Year festival, commonly observed April 13–15."),
            f("Ram Navami", "2027-04-15", "India", "Hindu festival celebrating the birth of Lord Rama; regional observance can vary."),
            f("Mahavir Jayanti", "2027-04-19", "India · Jain", "Jain festival commemorating the birth of Mahavira."),
            f("Earth Day", "2027-04-22", "Global", "Environmental awareness day."),
            f("International Workers' Day / May Day", "2027-05-01", "Global", "Workers' day observed in many countries."),
            f("Eid al-Adha / Bakrid (expected)", "2027-05-17", "Global · Islamic", "Tentative date; final date depends on local moon sighting."),
            f("Buddha Purnima / Vesak", "2027-05-20", "South & East Asia", "Buddhist observance of the Buddha's birth, enlightenment and passing; dates vary by tradition."),
            f("World Environment Day", "2027-06-05", "Global", "United Nations environment awareness day."),
            f("Muharram / Islamic New Year (expected)", "2027-06-16", "Global · Islamic", "Tentative date; Islamic calendar observance depends on moon sighting."),
            f("International Yoga Day", "2027-06-21", "Global · India", "United Nations International Day of Yoga."),
            f("Canada Day", "2027-07-01", "Canada", "Canadian national day."),
            f("Independence Day (United States)", "2027-07-04", "United States", "US national day."),
            f("Raksha Bandhan", "2027-08-17", "India", "Hindu festival celebrating the sibling bond; date may vary by regional Panchang."),
            f("Janmashtami", "2027-08-25", "India", "Hindu festival celebrating the birth of Krishna; Vaishnav observance."),
            f("Ganesh Chaturthi", "2027-09-04", "India", "Festival celebrating Lord Ganesha; regional dates and celebrations vary."),
            f("Onam", "2027-09-12", "India · Kerala", "Kerala harvest and cultural festival; date is based on the regional calendar."),
            f("Mid-Autumn Festival", "2027-09-15", "China · East Asia", "Moon festival celebrated in China and several East Asian communities."),
            f("Oktoberfest begins", "2027-09-18", "Germany · Munich", "Munich Oktoberfest season; published event window runs into early October."),
            f("Rosh Hashanah (Jewish New Year)", "2027-10-02", "Global · Jewish", "Jewish New Year; begins at sundown on the preceding evening."),
            f("Gandhi Jayanti", "2027-10-02", "India", "Indian national observance marking Mahatma Gandhi's birth anniversary."),
            f("Dussehra / Vijayadashami", "2027-10-09", "India", "Festival marking the victory of good over evil; regional observance varies."),
            f("Yom Kippur", "2027-10-11", "Global · Jewish", "Jewish Day of Atonement; begins at sundown on the preceding evening."),
            f("Oktoberfest ends", "2027-10-03", "Germany · Munich", "Last day of the 2027 Munich Oktoberfest event window."),
            f("Naraka Chaturdashi", "2027-10-28", "India", "Diwali festival period; regional dates may vary."),
            f("Diwali / Deepavali", "2027-10-29", "India · Global", "Festival of lights; date follows the Hindu lunisolar calendar."),
            f("Día de los Muertos / Day of the Dead", "2027-11-01", "Mexico", "Mexican tradition honoring deceased loved ones; celebrations often span Nov 1–2."),
            f("Chhath Puja", "2027-11-04", "India · Bihar & North India", "Sun-worship festival; date follows the regional lunar calendar."),
            f("Guru Nanak Gurpurab", "2027-11-14", "India · Sikh", "Sikh celebration of Guru Nanak Dev Ji's birth."),
            f("Thanksgiving (United States)", "2027-11-25", "United States", "US Thanksgiving, observed on the fourth Thursday of November."),
            f("Christmas Day", "2027-12-25", "Global · Christian", "Christian festival observed worldwide; local customs vary.")
        );

        for (Festival festival : festivals) {
            Instant start = LocalDate.parse(festival.date()).atTime(9, 0).atZone(APP_ZONE).toInstant();
            boolean exists = events.findAll().stream().anyMatch(e ->
                festival.title().equalsIgnoreCase(e.getTitle()) && e.getStartsAt() != null &&
                e.getStartsAt().atZone(APP_ZONE).toLocalDate().equals(LocalDate.parse(festival.date())));
            if (!exists) {
                CalendarEvent event = new CalendarEvent();
                event.setTitle(festival.title());
                event.setCategory("Festival · " + festival.region());
                event.setStartsAt(start);
                event.setNotes(festival.description() + " 2027 starter calendar entry. Dates for lunar/religious observances may vary by region; verify locally.");
                events.save(event);
            }
        }

        // One clearly-labelled dummy calendar entry on every date from 2026 through 2030.
        // These sample entries are separate from named real-world festivals and fill every day.
        Set<LocalDate> demoDates = new HashSet<>();
        for (CalendarEvent e : events.findAll()) {
            if ("Daily Festival · Demo".equalsIgnoreCase(e.getCategory()) && e.getStartsAt() != null)
                demoDates.add(e.getStartsAt().atZone(APP_ZONE).toLocalDate());
        }
        List<CalendarEvent> missingDailyEvents = new java.util.ArrayList<>();
        for (LocalDate day = LocalDate.of(2026, 1, 1); !day.isAfter(LocalDate.of(2030, 12, 31)); day = day.plusDays(1)) {
            if (demoDates.contains(day)) continue;
            CalendarEvent event = new CalendarEvent();
            event.setTitle("Daily Festival Demo · " + day.format(java.time.format.DateTimeFormatter.ofPattern("dd MMM yyyy", java.util.Locale.ENGLISH)));
            event.setCategory("Daily Festival · Demo");
            event.setStartsAt(day.atTime(9, 0).atZone(APP_ZONE).toInstant());
            event.setNotes("Daily dummy calendar event/festival entry for display and testing. This is not an official festival or public holiday.");
            missingDailyEvents.add(event);
        }
        if (!missingDailyEvents.isEmpty()) {
            events.saveAll(missingDailyEvents);
            System.out.println("Pillu planner: seeded " + missingDailyEvents.size() + " daily demo calendar events (2026–2030).");
        }
    }

    private void seedNotes() {
        List<DemoNote> data = List.of(
            new DemoNote("DEMO — Weekly planning", "Top priorities this week:\n1. Finish the most important task.\n2. Review calendar commitments.\n3. Keep a little buffer time."),
            new DemoNote("DEMO — Project ideas", "Capture ideas here before they get lost. Add a short goal, next action and deadline for each idea."),
            new DemoNote("DEMO — Shopping list", "Groceries\n• Milk\n• Fruits\n• Vegetables\n• Tea and coffee\n• Household essentials"),
            new DemoNote("DEMO — Meeting notes", "Agenda:\n• Current progress\n• Open questions\n• Decisions\n• Owners and next steps"),
            new DemoNote("DEMO — Reading list", "1. A book on focus and deep work\n2. A technology article\n3. A long-form essay to revisit"),
            new DemoNote("DEMO — Useful links", "Save useful URLs in the Utility Hub Bookmarks Manager. Add a short note here about why each link matters."),
            new DemoNote("DEMO — Travel checklist", "Before leaving:\n• Confirm booking\n• Check weather\n• Pack essentials\n• Carry ID and chargers"),
            new DemoNote("DEMO — Ideas to explore", "Try one small experiment, write down what happened, and decide whether to continue.")
        );
        for (DemoNote item : data) if (notes.findAll().stream().noneMatch(n -> item.title().equalsIgnoreCase(n.getTitle()))) {
            PlannerNote note = new PlannerNote(); note.setTitle(item.title()); note.setContent(item.content()); note.setLinkedType(""); notes.save(note);
        }
    }

    private void seedTasks() {
        LocalDate today = LocalDate.now(APP_ZONE);
        List<DemoTask> data = List.of(
            new DemoTask("DEMO — Review weekly priorities", 1),
            new DemoTask("DEMO — Organize downloads folder", 2),
            new DemoTask("DEMO — Review upcoming calendar events", 3),
            new DemoTask("DEMO — Back up important documents", 4),
            new DemoTask("DEMO — Clean up old notes", 5),
            new DemoTask("DEMO — Update project checklist", 7),
            new DemoTask("DEMO — Review saved bookmarks", 9),
            new DemoTask("DEMO — Plan next week's schedule", 10),
            new DemoTask("DEMO — Check monthly subscriptions", 14),
            new DemoTask("DEMO — Review monthly goals", 20)
        );
        for (DemoTask item : data) if (tasks.findAll().stream().noneMatch(t -> item.title().equalsIgnoreCase(t.getTitle()))) {
            Task task = new Task(); task.setTitle(item.title()); task.setDueDate(today.plusDays(item.daysFromToday())); tasks.save(task);
        }
    }

    private void seedReminders() {
        Instant now = Instant.now();
        List<DemoReminder> data = List.of(
            new DemoReminder("DEMO — Check tomorrow's plan", 1, "Take a quick look at tomorrow's calendar."),
            new DemoReminder("DEMO — Review pending tasks", 2, "Review the tasks that are still pending."),
            new DemoReminder("DEMO — Back up important files", 3, "Remember to back up important files."),
            new DemoReminder("DEMO — Weekly planning check-in", 5, "Take a few minutes to plan the coming week."),
            new DemoReminder("DEMO — Review saved notes", 7, "Revisit notes and update anything that has changed."),
            new DemoReminder("DEMO — Monthly expense review", 10, "Review this month's expenses and subscriptions."),
            new DemoReminder("DEMO — Clean up bookmarks", 12, "Remove outdated bookmarks and organize useful links."),
            new DemoReminder("DEMO — Monthly goals check-in", 14, "Check progress on your monthly goals.")
        );
        for (DemoReminder item : data) if (reminders.findAll().stream().noneMatch(r -> item.title().equalsIgnoreCase(r.getTitle()))) {
            Reminder reminder = new Reminder();
            reminder.setTitle(item.title());
            reminder.setRemindAt(now.plus(Duration.ofDays(item.daysFromNow())));
            reminder.setVoiceMessage(item.voiceMessage());
            reminder.setRepeatType("NONE");
            reminder.setEnabled(false); // Demo reminders are visible but cannot trigger accidental notifications.
            reminders.save(reminder);
        }
    }

    private Festival f(String title, String date, String region, String description) {
        return new Festival(title, date, region, description);
    }
    private record Festival(String title, String date, String region, String description) {}
    private record DemoNote(String title, String content) {}
    private record DemoTask(String title, int daysFromToday) {}
    private record DemoReminder(String title, int daysFromNow, String voiceMessage) {}
}
