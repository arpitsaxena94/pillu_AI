package com.pillu.controller;
import com.pillu.model.*;
import com.pillu.repo.*;
import com.pillu.service.AiService;
import com.pillu.service.WebPushService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.time.Instant;
import java.util.*;

@RestController @RequestMapping("/api")
public class ApiController {
 private final ReminderRepository reminders; private final TaskRepository tasks;
 private final ChatRepository chats; private final CalendarEventRepository events; private final AiMemoryRepository memories; private final PlannerNoteRepository plannerNotes; private final PushSubscriptionRepository pushSubscriptions; private final CompanionRepository companions; private final AiService ai; private final WebPushService webPush;
 public ApiController(ReminderRepository r,TaskRepository t,ChatRepository c,CalendarEventRepository e,AiMemoryRepository m,PlannerNoteRepository pn,PushSubscriptionRepository ps,CompanionRepository cp,AiService a,WebPushService wp){reminders=r;tasks=t;chats=c;events=e;memories=m;plannerNotes=pn;pushSubscriptions=ps;companions=cp;ai=a;webPush=wp;}
 @GetMapping("/health") public Map<String,String> health(){return Map.of("status","ok","app","Pillu AI");}
 @GetMapping("/reminders") public List<Reminder> reminders(){return reminders.findAllByOrderByRemindAtAsc();}
 @PostMapping("/reminders") @ResponseStatus(HttpStatus.CREATED) public Reminder addReminder(@RequestBody Map<String,String>b){
  String title=b.getOrDefault("title","").trim(); if(title.isEmpty()||b.get("remindAt")==null)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Title and remindAt required");
  Reminder r=new Reminder();r.setTitle(title);r.setRemindAt(Instant.parse(b.get("remindAt")));r.setRepeatType(b.getOrDefault("repeatType","NONE"));r.setVoiceMessage(b.getOrDefault("voiceMessage",""));r.setLinkedType(b.getOrDefault("linkedType",""));if(b.get("linkedId")!=null&&!b.get("linkedId").isBlank())r.setLinkedId(Long.parseLong(b.get("linkedId")));return reminders.save(r);
 }
 @PutMapping("/reminders/{id}") public Reminder updateReminder(@PathVariable Long id,@RequestBody Map<String,String>b){
  Reminder r=reminders.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Reminder not found"));
  if(b.containsKey("title")){String title=b.get("title").trim();if(title.isEmpty())throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Title required");r.setTitle(title);}
  boolean scheduleChanged=b.containsKey("remindAt")||b.containsKey("repeatType");
  if(b.containsKey("remindAt"))r.setRemindAt(Instant.parse(b.get("remindAt")));
  if(b.containsKey("repeatType"))r.setRepeatType(b.get("repeatType"));
  if(b.containsKey("voiceMessage"))r.setVoiceMessage(b.get("voiceMessage"));
  if(b.containsKey("linkedType"))r.setLinkedType(b.get("linkedType"));
  if(b.containsKey("linkedId"))r.setLinkedId(b.get("linkedId")==null||b.get("linkedId").isBlank()?null:Long.parseLong(b.get("linkedId")));
  if(b.containsKey("enabled")){
   boolean enabled=Boolean.parseBoolean(b.get("enabled"));
   r.setEnabled(enabled);
   if(enabled)r.setNotified(false);
  }
  if(scheduleChanged){r.setCompleted(false);r.setNotified(false);r.setLastTriggeredAt(null);}
  return reminders.save(r);
 }
 @PatchMapping("/reminders/{id}/complete") public Reminder completeReminder(@PathVariable Long id){Reminder r=reminders.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND));r.setCompleted(!r.isCompleted());if(!r.isCompleted())r.setNotified(false);return reminders.save(r);}
 @DeleteMapping("/reminders/{id}") public void deleteReminder(@PathVariable Long id){reminders.deleteById(id);}
 @GetMapping("/tasks") public List<Task> tasks(){return tasks.findAllByOrderByDueDateAsc();}
 @PostMapping("/tasks") @ResponseStatus(HttpStatus.CREATED) public Task addTask(@RequestBody Map<String,String>b){
  String title=b.getOrDefault("title","").trim();if(title.isEmpty())throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Title required");
  Task t=new Task();t.setTitle(title);if(b.get("dueDate")!=null&&!b.get("dueDate").isBlank())t.setDueDate(java.time.LocalDate.parse(b.get("dueDate")));return tasks.save(t);
 }
 @PutMapping("/tasks/{id}") public Task updateTask(@PathVariable Long id,@RequestBody Map<String,String>b){
  Task t=tasks.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Task not found"));
  if(b.containsKey("title")){String title=b.get("title").trim();if(title.isEmpty())throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Title required");t.setTitle(title);}
  if(b.containsKey("dueDate"))t.setDueDate(b.get("dueDate")==null||b.get("dueDate").isBlank()?null:java.time.LocalDate.parse(b.get("dueDate")));t.setNotified(false);
  return tasks.save(t);
 }
 @PatchMapping("/tasks/{id}/toggle") public Task toggleTask(@PathVariable Long id){Task t=tasks.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND));t.setCompleted(!t.isCompleted());return tasks.save(t);}
 @DeleteMapping("/tasks/{id}") public void deleteTask(@PathVariable Long id){tasks.deleteById(id);}
 @GetMapping("/events") public List<CalendarEvent> events(){return events.findAllByOrderByStartsAtAsc();}
 @PostMapping("/events") @ResponseStatus(HttpStatus.CREATED) public CalendarEvent addEvent(@RequestBody Map<String,String>b){
  String title=b.getOrDefault("title","").trim();if(title.isEmpty()||b.get("startsAt")==null)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Title and startsAt required");
  CalendarEvent e=new CalendarEvent();e.setTitle(title);e.setCategory(b.getOrDefault("category","Personal"));e.setStartsAt(Instant.parse(b.get("startsAt")));e.setNotes(b.getOrDefault("notes",""));return events.save(e);
 }
 @PutMapping("/events/{id}") public CalendarEvent updateEvent(@PathVariable Long id,@RequestBody Map<String,String>b){
  CalendarEvent e=events.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Event not found"));
  if(b.containsKey("title")){String title=b.get("title").trim();if(title.isEmpty())throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Title required");e.setTitle(title);}
  if(b.containsKey("category"))e.setCategory(b.get("category"));if(b.containsKey("startsAt"))e.setStartsAt(Instant.parse(b.get("startsAt")));
  if(b.containsKey("notes"))e.setNotes(b.get("notes"));e.setNotified(false);return events.save(e);
 }
 @DeleteMapping("/events/{id}") public void deleteEvent(@PathVariable Long id){events.deleteById(id);}

 @GetMapping("/notes") public List<PlannerNote> plannerNotes(){return plannerNotes.findAllByOrderByUpdatedAtDesc();}
 @PostMapping("/notes") @ResponseStatus(HttpStatus.CREATED) public PlannerNote addPlannerNote(@RequestBody Map<String,String>b){
  String title=b.getOrDefault("title","").trim();String content=b.getOrDefault("content","").trim();
  if(title.isEmpty()&&content.isEmpty())throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Note title or content required");
  PlannerNote n=new PlannerNote();n.setTitle(title.isEmpty()?"Untitled note":title);n.setContent(content);n.setLinkedType(b.getOrDefault("linkedType",""));n.setLinkedId(b.get("linkedId"));if(b.get("reminderAt")!=null&&!b.get("reminderAt").isBlank())n.setReminderAt(Instant.parse(b.get("reminderAt")));return plannerNotes.save(n);
 }
 @PutMapping("/notes/{id}") public PlannerNote updatePlannerNote(@PathVariable Long id,@RequestBody Map<String,String>b){
  PlannerNote n=plannerNotes.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Note not found"));
  if(b.containsKey("title"))n.setTitle(b.get("title"));if(b.containsKey("content"))n.setContent(b.get("content"));
  if(b.containsKey("linkedType"))n.setLinkedType(b.get("linkedType"));if(b.containsKey("linkedId"))n.setLinkedId(b.get("linkedId"));if(b.containsKey("reminderAt"))n.setReminderAt(b.get("reminderAt")==null||b.get("reminderAt").isBlank()?null:Instant.parse(b.get("reminderAt")));return plannerNotes.save(n);
 }
 @DeleteMapping("/notes/{id}") public void deletePlannerNote(@PathVariable Long id){plannerNotes.deleteById(id);}
 @GetMapping("/memories") public List<AiMemory> memories(){return memories.findTop30ByOrderByCreatedAtDesc();}
 @PostMapping("/memories") @ResponseStatus(HttpStatus.CREATED) public AiMemory addMemory(@RequestBody Map<String,String>b){
  String content=b.getOrDefault("content","").trim();if(content.isEmpty())throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Memory content required");
  if(content.length()>2000)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Memory too long");
  AiMemory m=new AiMemory();m.setContent(content);m.setCategory(b.getOrDefault("category","Personal"));return memories.save(m);
 }
 @DeleteMapping("/memories/{id}") public void deleteMemory(@PathVariable Long id){memories.deleteById(id);}

 @GetMapping("/companion") public CompanionProfile companion(){return companions.findById(1L).orElse(null);}
 @PutMapping("/companion") public CompanionProfile saveCompanion(@RequestBody Map<String,String>b){
  String name=b.getOrDefault("name","").trim();if(name.isEmpty())throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Companion name required");
  CompanionProfile p=companions.findById(1L).orElseGet(CompanionProfile::new);p.setId(1L);p.setName(name.substring(0,Math.min(160,name.length())));
  p.setRole(limit(b.get("role"),160));p.setPersonality(limit(b.get("personality"),2000));p.setBio(limit(b.get("bio"),2000));p.setTraits(limit(b.get("traits"),2000));p.setQuirks(limit(b.get("quirks"),2000));p.setBackstory(limit(b.get("backstory"),2000));p.setImageUrl(limit(b.get("imageUrl"),1000));p.setSourceSession(limit(b.get("sourceSession"),200));p.setSourceCharacterId(limit(b.get("sourceCharacterId"),40));
  String voice=b.getOrDefault("voiceStyle","anime-girl");p.setVoiceStyle("anime-boy".equals(voice)?"anime-boy":"anime-girl");return companions.save(p);
 }
 @DeleteMapping("/companion") public void clearCompanion(){companions.deleteById(1L);}
 private String limit(String value,int max){if(value==null)return "";String s=value.trim();return s.substring(0,Math.min(max,s.length()));}
 @GetMapping("/push/status") public Map<String,Object> pushStatus(){return webPush.status();}
 @GetMapping("/push/public-key") public Map<String,String> pushPublicKey(){return Map.of("publicKey",webPush.publicKey());}
 @PostMapping("/push/test") public Map<String,Object> testPush(){return webPush.sendTest();}
 @PostMapping("/push/subscribe") @ResponseStatus(HttpStatus.CREATED) public Map<String,String> subscribePush(@RequestBody Map<String,Object> b){
  Map<String,Object> keys=(Map<String,Object>)b.getOrDefault("keys",Map.of());
  String endpoint=Objects.toString(b.get("endpoint"),"");
  if(endpoint.isBlank())throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Push endpoint required");
  PushSubscription s=pushSubscriptions.findByEndpoint(endpoint).orElseGet(PushSubscription::new);
  s.setEndpoint(endpoint);s.setP256dh(Objects.toString(keys.get("p256dh"),""));s.setAuth(Objects.toString(keys.get("auth"),""));
  pushSubscriptions.save(s);return Map.of("status","subscribed");
 }
 @GetMapping("/chat/history") public List<ChatMessage> history(){return chats.findTop50ByOrderByCreatedAtAsc();}
 @PostMapping("/chat") public Map<String,String> chat(@RequestBody Map<String,String>b){
  String text=b.getOrDefault("message","").trim();if(text.isEmpty())throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Message required");
  chats.save(new ChatMessage("user",text));String answer=ai.reply(text);chats.save(new ChatMessage("assistant",answer));return Map.of("reply",answer);
 }
}
