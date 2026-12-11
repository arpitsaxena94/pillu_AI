package com.pillu.model;
import jakarta.persistence.*;
import java.time.Instant;
@Entity
public class AiMemory {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 @Column(length=2000, nullable=false) private String content;
 private String category = "Personal";
 private Instant createdAt = Instant.now();
 public Long getId(){return id;} public String getContent(){return content;} public void setContent(String v){content=v;}
 public String getCategory(){return category;} public void setCategory(String v){category=v;}
 public Instant getCreatedAt(){return createdAt;}
}
