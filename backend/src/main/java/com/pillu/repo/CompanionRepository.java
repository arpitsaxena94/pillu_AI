package com.pillu.repo;

import com.pillu.model.CompanionProfile;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CompanionRepository extends JpaRepository<CompanionProfile, Long> {}
