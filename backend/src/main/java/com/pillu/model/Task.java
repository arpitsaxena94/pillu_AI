package com.pillu.model;

import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
public class Task {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 private String title;
 private LocalDate dueDate;
 private boolean completed = false;
 public Long getId(){return id;} public String getTitle(){return title;}
 public void setTitle(String v){title=v;} public LocalDate getDueDate(){return dueDate;}
 public void setDueDate(LocalDate v){dueDate=v;} public boolean isCompleted(){return completed;}
 public void setCompleted(boolean v){completed=v;}
}
