package com.pillu.repo;
import com.pillu.model.PlannerNote;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface PlannerNoteRepository extends JpaRepository<PlannerNote,Long> {
 List<PlannerNote> findAllByOrderByUpdatedAtDesc();
}