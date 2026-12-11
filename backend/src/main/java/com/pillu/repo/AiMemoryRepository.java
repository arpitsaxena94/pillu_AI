package com.pillu.repo;
import com.pillu.model.AiMemory;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface AiMemoryRepository extends JpaRepository<AiMemory,Long> {
 List<AiMemory> findTop30ByOrderByCreatedAtDesc();
}
