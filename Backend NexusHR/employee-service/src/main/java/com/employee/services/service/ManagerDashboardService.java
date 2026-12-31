package com.employee.services.service;

import com.employee.dtos.response.ManagerDashboardDto;

public interface ManagerDashboardService {

    ManagerDashboardDto getDashboard(String managerEmail);
}
