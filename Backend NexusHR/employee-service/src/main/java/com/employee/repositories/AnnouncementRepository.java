package com.employee.repositories;

import com.employee.domain.entity.Announcement;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AnnouncementRepository extends JpaRepository<Announcement, Long> {

    // Only the newest 20, so the answer stays small after years of news
    List<Announcement> findTop20ByOrderByCreatedAtDesc();
}
