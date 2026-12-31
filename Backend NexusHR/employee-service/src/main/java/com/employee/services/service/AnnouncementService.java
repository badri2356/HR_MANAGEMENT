package com.employee.services.service;

import com.employee.dtos.request.AnnouncementRequestDto;
import com.employee.dtos.response.AnnouncementResponseDto;

import java.util.List;

public interface AnnouncementService {

    AnnouncementResponseDto create(AnnouncementRequestDto request, String authorEmail);

    List<AnnouncementResponseDto> getLatest();

    void delete(Long id);
}
