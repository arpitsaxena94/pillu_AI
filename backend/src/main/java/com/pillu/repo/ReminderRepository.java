package com.pillu.repo;
import com.pillu.model.Reminder;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.Instant;
import java.util.List;
public interface ReminderRepository extends JpaRepository<Reminder,Long> {
 List<Reminder> findAllByOrderByRemindAtAsc();
 List<Reminder> findByEnabledTrueAndNotifiedFalseAndCompletedFalseAndRemindAtLessThanEqual(Instant now);
}