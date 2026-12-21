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
     * Removes obsolete generic filler rows so the calendar shows named festival entries.
     */
    private void removeFictionalFestivalFillers() {
        List<CalendarEvent> oldFillers = events.findAll().stream()
            .filter(e -> {
                String title = e.getTitle() == null ? "" : e.getTitle();
                String category = e.getCategory() == null ? "" : e.getCategory();
                String normalizedTitle = title.trim().toLowerCase(java.util.Locale.ROOT);
                String normalizedCategory = category.trim().toLowerCase(java.util.Locale.ROOT);
                return normalizedTitle.startsWith("demo fictional")
                    || normalizedTitle.startsWith("daily festival demo")
                    || normalizedCategory.equals("fictional demo festival")
                    || normalizedCategory.startsWith("daily festival")
                    || normalizedCategory.startsWith("daily festival ·");
            }).toList();
        if (!oldFillers.isEmpty()) {
            events.deleteAll(oldFillers);
            events.flush();
            System.out.println("Pillu planner: removed " + oldFillers.size() + " obsolete generic daily festival rows.");
        }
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

        // A named, clearly fictional world-culture festival for every date, 2026–2030.
        // These are creative demo events, not claims about real-world holidays.
        List<WorldFestival> worldFestivals = List.of(
            new WorldFestival("Lanterns of a Thousand Dreams", "East Asia", "A glowing evening of handmade lanterns, wishes and family stories."),
            new WorldFestival("Festival of Floating Gardens", "Southeast Asia", "A celebration of rivers, water gardens, flowers and gentle boat parades."),
            new WorldFestival("Golden Harvest Carnival", "South Asia", "A joyful harvest gathering with folk music, seasonal food and dancing."),
            new WorldFestival("Desert Star Celebration", "North Africa", "An imagined night market beneath the stars with music, crafts and storytelling."),
            new WorldFestival("Festival of Painted Skies", "South America", "A colourful community celebration of kites, art and open-air performances."),
            new WorldFestival("Aurora Lights Festival", "Nordic Countries", "A winter-inspired gathering of light installations, music and warm food."),
            new WorldFestival("Ocean of Blue Festival", "Oceania", "A coastal celebration of the sea, conservation, sailing and island culture."),
            new WorldFestival("Moonflower Nights", "Middle East", "An evening celebration of poetry, fragrant gardens, coffee and music."),
            new WorldFestival("Rainbow Streets Carnival", "Caribbean", "A lively street festival with costumes, rhythm, dance and shared food."),
            new WorldFestival("Heritage Drum Festival", "West Africa", "A fictional celebration of percussion, oral history, craft and community."),
            new WorldFestival("Festival of a Hundred Flavours", "Global", "A friendly international food fair featuring recipes from many cultures."),
            new WorldFestival("World Storytelling Daydream", "Global", "A gathering for folktales, legends, theatre and stories passed between generations."),
            new WorldFestival("Blooming Earth Festival", "Europe", "A spring-inspired celebration of gardens, flowers and local makers."),
            new WorldFestival("Festival of Paper Wonders", "Japan-inspired · Global", "An imaginative showcase of origami, paper art, books and creativity."),
            new WorldFestival("Silk Road Music Gathering", "Central Asia", "A fictional cross-cultural music celebration inspired by historic trade routes."),
            new WorldFestival("Candlelight of Kindness", "Global", "A community evening devoted to gratitude, friendship and small acts of kindness."),
            new WorldFestival("Festival of Sacred Rivers", "Global", "An environmental and cultural gathering celebrating rivers and clean water."),
            new WorldFestival("Mountain Echoes Festival", "Himalayan Region", "A celebration of mountain music, crafts, local cuisine and nature."),
            new WorldFestival("Spice Route Celebration", "Indian Ocean", "A colourful food and craft festival inspired by the meeting of coastal cultures."),
            new WorldFestival("Festival of New Beginnings", "Global", "A hopeful celebration of fresh starts, resolutions and community projects."),
            new WorldFestival("Firefly Garden Festival", "Southeast Asia", "A magical evening of garden lights, ecology walks and outdoor performances."),
            new WorldFestival("World Friendship Parade", "Global", "A fictional parade celebrating friendship, cultural exchange and togetherness."),
            new WorldFestival("Festival of Silver Waves", "Mediterranean", "A coastal arts gathering with music, sailing stories and seafood traditions."),
            new WorldFestival("Harvest Moon Feast", "East Asia", "A moonlit gathering with seasonal dishes, family games and poetry."),
            new WorldFestival("Festival of Bright Ideas", "Global", "A playful celebration of inventions, learning, science and imagination."),
            new WorldFestival("African Art & Rhythm Fair", "Africa", "A fictional showcase of visual art, dance, textiles and live rhythm."),
            new WorldFestival("Festival of Warm Welcomes", "Global", "A community celebration of hospitality, shared meals and new neighbours."),
            new WorldFestival("Coral Garden Celebration", "Oceania", "An ocean-themed festival highlighting reefs, marine life and island creativity."),
            new WorldFestival("Festival of Golden Leaves", "East Asia", "An autumn-inspired gathering of poetry, tea, crafts and changing leaves."),
            new WorldFestival("Starlight Music Picnic", "Global", "An open-air evening of acoustic music, local food and sky watching."),
            new WorldFestival("Festival of Living Traditions", "Global", "A fictional cultural fair celebrating traditional crafts, clothing and dance."),
            new WorldFestival("Winter Hearth Celebration", "Europe", "A cosy seasonal gathering with warm drinks, handmade gifts and music."),
            new WorldFestival("Festival of Peaceful Horizons", "Global", "A day for reflection, inter-cultural dialogue and community service."),
            new WorldFestival("Kite Rivers Festival", "South Asia", "A bright outdoor celebration of kites, wind, colour and friendly contests."),
            new WorldFestival("Festival of the Blue Planet", "Global", "A creative day for ocean awareness, clean-up projects and nature workshops."),
            new WorldFestival("Night of a Million Colours", "Latin America", "An imagined night carnival filled with murals, dance, costumes and music.")
        );
        Set<LocalDate> namedDemoDates = new HashSet<>();
        for (CalendarEvent e : events.findAll()) {
            if (e.getCategory() != null && e.getCategory().startsWith("World Festival · Demo ·") && e.getStartsAt() != null)
                namedDemoDates.add(e.getStartsAt().atZone(APP_ZONE).toLocalDate());
        }
        List<CalendarEvent> missingWorldFestivals = new java.util.ArrayList<>();
        LocalDate firstDay = LocalDate.of(2026, 1, 1);
        LocalDate lastDay = LocalDate.of(2030, 12, 31);
        for (LocalDate day = firstDay; !day.isAfter(lastDay); day = day.plusDays(1)) {
            if (namedDemoDates.contains(day)) continue;
            WorldFestival festival = worldFestivals.get((int) (day.toEpochDay() % worldFestivals.size()));
            CalendarEvent event = new CalendarEvent();
            event.setTitle(festival.name());
            event.setCategory("World Festival · Demo · " + festival.region());
            event.setStartsAt(day.atTime(9, 0).atZone(APP_ZONE).toInstant());
            event.setNotes(festival.description() + " Fictional worldwide demo festival for calendar testing; not an official holiday.");
            missingWorldFestivals.add(event);
        }
        if (!missingWorldFestivals.isEmpty()) {
            events.saveAll(missingWorldFestivals);
            System.out.println("Pillu planner: seeded " + missingWorldFestivals.size() + " named world demo festivals (2026–2030).");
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
    private record WorldFestival(String name, String region, String description) {}
    private record Festival(String title, String date, String region, String description) {}
    private record DemoNote(String title, String content) {}
    private record DemoTask(String title, int daysFromToday) {}
    private record DemoReminder(String title, int daysFromNow, String voiceMessage) {}
}
