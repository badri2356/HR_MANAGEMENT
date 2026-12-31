package com.employee;

import com.employee.domain.enums.ExportFormat;
import com.employee.services.serviceImpl.TableFileService;
import com.lowagie.text.pdf.PdfReader;
import com.lowagie.text.pdf.parser.PdfTextExtractor;
import org.apache.poi.ss.usermodel.CellType;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.util.Arrays;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ExportTests {

    private final TableFileService service = new TableFileService();
    private final List<String> headers = List.of("Name", "Phone", "Net pay");
    // Arrays.asList allows null: this person has no phone number
    private final List<List<Object>> rows = List.of(Arrays.asList("Test Person", null, new BigDecimal("1500.50")));

    // Why: HR must be able to add up the money column in Excel, so it can't be text
    @Test
    void excelKeepsNumbersAsNumbers() throws IOException {
        byte[] file = service.create(ExportFormat.XLSX, "Payroll", headers, rows);

        try (XSSFWorkbook workbook = new XSSFWorkbook(new ByteArrayInputStream(file))) {
            Row row = workbook.getSheetAt(0).getRow(1);
            assertEquals("Test Person", row.getCell(0).getStringCellValue());
            assertEquals("", row.getCell(1).getStringCellValue());
            assertEquals(CellType.NUMERIC, row.getCell(2).getCellType());
            assertEquals(1500.50, row.getCell(2).getNumericCellValue());
        }
    }

    @Test
    void pdfContainsTheRow() throws IOException {
        byte[] file = service.create(ExportFormat.PDF, "Payroll", headers, rows);

        String text = new PdfTextExtractor(new PdfReader(file)).getTextFromPage(1);
        assertTrue(text.contains("Test Person"));
        assertTrue(text.contains("1500.50"));
    }
}
