package com.employee;

import com.employee.domain.enums.RiskLevel;
import com.employee.dtos.response.AttritionInsightDto;
import com.employee.dtos.response.AttritionPrediction;
import com.employee.services.service.InsightService;
import com.employee.services.serviceImpl.AttritionPredictionServiceImpl;
import org.junit.jupiter.api.Test;
import org.springframework.ai.chat.client.ChatClient;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class AiFallbackTests {

    // Why: the page must still show reasons when Ollama is not running
    @Test
    void whenAiFailsTheRuleBasedReasonsAreReturned() {
        // Given: the rules have an answer, but the AI throws an error
        List<String> reasons = List.of("Already serving notice period");
        AttritionInsightDto rules = new AttritionInsightDto(
                1L, "Test Person", "IT", 100, RiskLevel.HIGH, 95.0, 4, 80.0, 0, 12, reasons);
        InsightService insightService = mock(InsightService.class);
        ChatClient chatClient = mock(ChatClient.class);
        when(insightService.getAttritionForEmployee(1L, null)).thenReturn(rules);
        when(chatClient.prompt()).thenThrow(new RuntimeException("Ollama is down"));

        // When
        AttritionPredictionServiceImpl service = new AttritionPredictionServiceImpl(insightService, chatClient);
        AttritionPrediction answer = service.predict(1L, null);

        // Then
        assertEquals("RULES", answer.source());
        assertEquals(reasons, answer.reasons());
    }
}
