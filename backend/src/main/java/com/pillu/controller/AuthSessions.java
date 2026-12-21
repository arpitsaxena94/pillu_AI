package com.pillu.controller;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
public final class AuthSessions {
 private static final Map<String,Instant> TOKENS=new ConcurrentHashMap<>();
 private AuthSessions(){}
 public static void put(String token,Instant expiry){TOKENS.put(token,expiry);}
 public static boolean valid(String token){Instant e=TOKENS.get(token);if(e==null)return false;if(e.isBefore(Instant.now())){TOKENS.remove(token);return false;}return true;}
 public static void remove(String token){TOKENS.remove(token);}
}