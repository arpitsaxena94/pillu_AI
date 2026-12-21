package com.pillu.model;
import jakarta.persistence.*;
import java.time.Instant;
@Entity
public class PlannerNote {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 @Column(nullable=false) private String title;
 @Column(length=12000) private String content;
 private String linkedType;
 private String linkedId;
 private Instant createdAt;
 private Instant updatedAt;
 private Instant reminderAt;
 @Column(nullable=false, columnDefinition="boolean default false") private boolean notified = false;
 @PrePersist protected void onCreate(){Instant now=Instant.now();createdAt=now;updatedAt=now;}
 @PreUpdate protected void onUpdate(){updatedAt=Instant.now();}
 public Long getId(){return id;}
 public String getTitle(){return title;} public void setTitle(String v){title=v;}
 public String getContent(){return content;} public void setContent(String v){content=v;}
 public String getLinkedType(){return linkedType;} public void setLinkedType(String v){linkedType=v;}
 public String getLinkedId(){return linkedId;} public void setLinkedId(String v){linkedId=v;}
 public Instant getCreatedAt(){return createdAt;} public Instant getUpdatedAt(){return updatedAt;}
 public Instant getReminderAt(){return reminderAt;} public void setReminderAt(Instant v){reminderAt=v; notified=false;}
 public boolean isNotified(){return notified;} public void setNotified(boolean v){notified=v;}
}