package com.employee.services.serviceImpl;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

@Slf4j
@Service
public class SmsService {
    private String text;

    public void send(String phone, String text){
        if(phone == null || phone.isBlank()){
            return;
        }
        log.info("[SMS simulated] to {}: {}", phone, text);
    }
}