
package com.pillu.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.pillu.model.ChatMessage;
import com.pillu.model.AiMemory;
import com.pillu.repo.ChatRepository;
import com.pillu.repo.AiMemoryRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.*;
import java.util.stream.Collectors;

@Service
public class AiService {

    @Value("${app.ai.base-url}")
    private String baseUrl;

    @Value("${app.ai.api-key}")
    private String apiKey;

    @Value("${app.ai.model}")
    private String model;

    private final ObjectMapper mapper = new ObjectMapper();
    private final ChatRepository chats;
    private final AiMemoryRepository memories;

    public AiService(ChatRepository chats, AiMemoryRepository memories) {
        this.chats = chats;
        this.memories = memories;
    }

    public String reply(String userText) {

        if (apiKey == null || apiKey.isBlank()) {
            return "Main Pillu AI hoon! Gemini API key configure nahi hui.";
        }

        try {
            String memoryContext = memories.findTop30ByOrderByCreatedAtDesc()
                    .stream()
                    .map(AiMemory::getContent)
                    .collect(Collectors.joining("\n- "));

            String system = """
                    You are Pillu AI, a warm, friendly, concise female-voiced personal assistant.
                    Speak naturally in the user's language (Hindi/Hinglish/English).
                    Address the user as Arpit when natural.
                    Help with daily planning, calendar, reminders and questions.
                    Never claim an event, task, reminder or memory was saved unless confirmed.
                    If the user asks to save a memory, direct them to the Memory section unless
                    a save action was confirmed.

                    Saved user memories:
                    - """ + (memoryContext.isBlank()
                    ? "No saved memories yet."
                    : memoryContext);

            List<Map<String, String>> messages = new ArrayList<>();

            // System instruction is first.
            messages.add(Map.of(
                    "role", "system",
                    "content", system
            ));

            // Load recent conversation history.
            List<ChatMessage> history =
                    chats.findTop50ByOrderByCreatedAtAsc();

            int start = Math.max(0, history.size() - 12);

            for (int i = start; i < history.size(); i++) {
                ChatMessage message = history.get(i);

                String role = message.getRole();

                if (("user".equals(role) || "assistant".equals(role))
                        && message.getContent() != null
                        && !message.getContent().isBlank()) {

                    messages.add(Map.of(
                            "role", role,
                            "content", message.getContent()
                    ));
                }
            }

            // Always ensure the final message is a user message.
            if (messages.size() == 1
                    || !"user".equals(messages.get(messages.size() - 1).get("role"))) {

                messages.add(Map.of(
                        "role", "user",
                        "content", userText
                ));
            }

            Map<String, Object> body = new LinkedHashMap<>();
            body.put("model", model);
            body.put("messages", messages);
            body.put("temperature", 0.7);

            String url = baseUrl.replaceAll("/+$", "") + "/chat/completions";

            RestClient client = RestClient.builder()
                    .baseUrl(url)
                    .defaultHeader(
                            HttpHeaders.AUTHORIZATION,
                            "Bearer " + apiKey
                    )
                    .build();

            String response = client.post()
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(String.class);

            JsonNode node = mapper.readTree(response);

            return node.path("choices")
                    .path(0)
                    .path("message")
                    .path("content")
                    .asText("Sorry, abhi response nahi mil paya.");

        } catch (Exception ex) {
            System.err.println("Pillu AI provider error: " + ex.getMessage());

            return "Pillu abhi AI service se connect nahi kar pa rahi. Please thodi der baad try karo.";
        }
    }
}
