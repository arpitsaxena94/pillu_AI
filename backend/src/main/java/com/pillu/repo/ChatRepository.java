package com.pillu.repo;
import com.pillu.model.ChatMessage;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface ChatRepository extends JpaRepository<ChatMessage,Long> {
 List<ChatMessage> findTop50ByOrderByCreatedAtAsc();
}
