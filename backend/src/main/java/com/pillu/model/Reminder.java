package com.pillu.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
public class Reminder {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 private String title;
 private Instant remindAt;
 private boolean completed = false;
 private boolean notified = false;
 public Long getId(){return id;} public String getTitle(){return title;}
 public void setTitle(String v){title=v;} public Instant getRemindAt(){return remindAt;}
 public void setRemindAt(Instant v){remindAt=v;} public boolean isCompleted(){return completed;}
 public void setCompleted(boolean v){completed=v;} public boolean isNotified(){return notified;}
 public void setNotified(boolean v){notified=v;}
}
