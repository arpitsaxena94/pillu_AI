package com.pillu.controller;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
@RestController
@RequestMapping("/api/auth")
public class AuthController {
 @Value("${app.auth.username:}") private String username;
 @Value("${app.auth.password:}") private String password;
 @PostMapping("/login") public Map<String,Object> login(@RequestBody Map<String,String> body) {
  if(username.isBlank()||password.isBlank()||!username.equals(body.getOrDefault("username",""))||!password.equals(body.getOrDefault("password",""))) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Invalid username or password");
  String token=UUID.randomUUID().toString(); AuthSessions.put(token,Instant.now().plusSeconds(43200));
  return Map.of("token",token,"username",username,"expiresIn",43200);
 }
 @PostMapping("/logout") public Map<String,Object> logout(@RequestHeader(value="Authorization",required=false) String h) { AuthSessions.remove(token(h)); return Map.of("ok",true); }
 @GetMapping("/me") public Map<String,Object> me(@RequestHeader(value="Authorization",required=false) String h) { if(!AuthSessions.valid(token(h))) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Session expired"); return Map.of("username",username); }
 private String token(String h){return h!=null&&h.startsWith("Bearer ")?h.substring(7):"";}
}