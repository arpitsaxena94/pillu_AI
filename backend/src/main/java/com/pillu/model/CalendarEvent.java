package com.pillu.model;
import jakarta.persistence.*;
import java.time.Instant;
@Entity
public class CalendarEvent {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 private String title;
 private String category;
 private Instant startsAt;
 private String notes;
 @Column(nullable=false, columnDefinition="boolean default false") private boolean notified = false;
 public Long getId(){return id;} public String getTitle(){return title;} public void setTitle(String v){title=v;}
 public String getCategory(){return category;} public void setCategory(String v){category=v;}
 public Instant getStartsAt(){return startsAt;} public void setStartsAt(Instant v){startsAt=v;}
 public String getNotes(){return notes;} public void setNotes(String v){notes=v;}
 public boolean isNotified(){return notified;} public void setNotified(boolean v){notified=v;}
}
