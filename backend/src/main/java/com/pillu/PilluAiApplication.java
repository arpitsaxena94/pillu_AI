package com.pillu;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class PilluAiApplication {
    public static void main(String[] args) {
        SpringApplication.run(PilluAiApplication.class, args);
    }
}
