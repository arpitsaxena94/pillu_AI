package com.pillu.repo;
import com.pillu.model.CalendarEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface CalendarEventRepository extends JpaRepository<CalendarEvent,Long> {
 List<CalendarEvent> findAllByOrderByStartsAtAsc();
}
