package com.pillu.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
public class ChatMessage {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 private String role;
 @Column(length=8000) private String content;
 private Instant createdAt = Instant.now();
 public ChatMessage() {}
 public ChatMessage(String role,String content){this.role=role;this.content=content;}
 public Long getId(){return id;} public String getRole(){return role;}
 public String getContent(){return content;} public Instant getCreatedAt(){return createdAt;}
}
