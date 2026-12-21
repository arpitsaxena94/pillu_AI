package com.pillu.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
public class Reminder {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 private String title;
 private Instant remindAt;\n private Instant lastTriggeredAt;
 private boolean completed = false;
 private boolean notified = false;
 @Column(nullable=false, columnDefinition="boolean default true") private boolean enabled = true;
 private String repeatType = "NONE";
 private String linkedType = "";
 private Long linkedId;
 @Column(length=1000) private String voiceMessage = "";
 public Long getId(){return id;} public String getTitle(){return title;}
 public void setTitle(String v){title=v;} public Instant getRemindAt(){return remindAt;}
 public void setRemindAt(Instant v){remindAt=v;} public Instant getLastTriggeredAt(){return lastTriggeredAt;} public void setLastTriggeredAt(Instant v){lastTriggeredAt=v;} public boolean isCompleted(){return completed;}
 public void setCompleted(boolean v){completed=v;} public boolean isNotified(){return notified;}
 public void setNotified(boolean v){notified=v;}
 public boolean isEnabled(){return enabled;} public void setEnabled(boolean v){enabled=v;}
 public String getRepeatType(){return repeatType;} public void setRepeatType(String v){repeatType=v==null?"NONE":v;}
 public String getVoiceMessage(){return voiceMessage;} public void setVoiceMessage(String v){voiceMessage=v;}
 public String getLinkedType(){return linkedType;} public void setLinkedType(String v){linkedType=v==null?"":v;}
 public Long getLinkedId(){return linkedId;} public void setLinkedId(Long v){linkedId=v;}
}