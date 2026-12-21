package com.pillu.security;
import com.pillu.controller.AuthSessions;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;
@Component
public class AuthInterceptor implements HandlerInterceptor {
 @Override public boolean preHandle(HttpServletRequest req,HttpServletResponse res,Object handler)throws Exception {
  if("OPTIONS".equalsIgnoreCase(req.getMethod()))return true;
  String h=req.getHeader("Authorization");String token=h!=null&&h.startsWith("Bearer ")?h.substring(7):"";
  if(!AuthSessions.valid(token)){res.setStatus(401);res.setContentType("application/json");res.getWriter().write("{\"error\":\"Unauthorized\"}");return false;}
  return true;
 }
}