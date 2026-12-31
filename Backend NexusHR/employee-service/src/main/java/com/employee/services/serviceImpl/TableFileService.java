package com.employee.services.serviceImpl;

import com.employee.domain.enums.ExportFormat;
import com.lowagie.text.Document;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.List;

// Turns a table (headers + rows) into an Excel or PDF file.
// It knows nothing about employees or payroll, so every export can use it.
@Service
public class TableFileService {

    private static final int MAX_COLUMN_WIDTH = 40;   // characters
    private static final Font TITLE = new Font(Font.HELVETICA, 16, Font.BOLD);
    private static final Font HEADER = new Font(Font.HELVETICA, 8, Font.BOLD);
    private static final Font TEXT = new Font(Font.HELVETICA, 8);
    private static final Color HEADER_GREY = new Color(230, 230, 230);

    public byte[] create(ExportFormat format, String title, List<String> headers, List<List<Object>> rows) {
        return format == ExportFormat.XLSX
                ? createExcel(title, headers, rows)
                : createPdf(title, headers, rows);
    }

    private byte[] createExcel(String title, List<String> headers, List<List<Object>> rows) {
        try (XSSFWorkbook workbook = new XSSFWorkbook();
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {

            Sheet sheet = workbook.createSheet(title);
            CellStyle bold = boldStyle(workbook);

            Row headerRow = sheet.createRow(0);
            for (int column = 0; column < headers.size(); column++) {
                Cell cell = headerRow.createCell(column);
                cell.setCellValue(headers.get(column));
                cell.setCellStyle(bold);
                sheet.setColumnWidth(column, columnWidth(column, headers, rows) * 256);   // Excel counts in 1/256 of a character
            }

            for (int i = 0; i < rows.size(); i++) {
                Row row = sheet.createRow(i + 1);   // row 0 is the header
                List<Object> values = rows.get(i);
                for (int column = 0; column < values.size(); column++) {
                    setValue(row.createCell(column), values.get(column));
                }
            }

            sheet.createFreezePane(0, 1);   // the header stays visible while scrolling
            workbook.write(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException("Could not create the Excel file", e);
        }
    }

    // Numbers stay numbers, so HR can add them up in Excel
    private void setValue(Cell cell, Object value) {
        if (value instanceof Number number) {
            cell.setCellValue(number.doubleValue());
        } else {
            cell.setCellValue(text(value));
        }
    }

    private CellStyle boldStyle(XSSFWorkbook workbook) {
        org.apache.poi.ss.usermodel.Font font = workbook.createFont();
        font.setBold(true);
        CellStyle style = workbook.createCellStyle();
        style.setFont(font);
        return style;
    }

    // We count characters ourselves: POI's autoSizeColumn needs fonts that the small Docker image does not have
    private int columnWidth(int column, List<String> headers, List<List<Object>> rows) {
        int longest = headers.get(column).length();
        for (List<Object> row : rows) {
            longest = Math.max(longest, text(row.get(column)).length());
        }
        return Math.min(longest + 2, MAX_COLUMN_WIDTH);
    }

    private byte[] createPdf(String title, List<String> headers, List<List<Object>> rows) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        Document document = new Document(PageSize.A4.rotate(), 30, 30, 30, 30);   // rotate = landscape, more room for columns
        PdfWriter.getInstance(document, out);
        document.open();

        Paragraph heading = new Paragraph("NexusHR: " + title, TITLE);
        heading.setSpacingAfter(12);
        document.add(heading);

        PdfPTable table = new PdfPTable(headers.size());
        table.setWidthPercentage(100);
        table.setHeaderRows(1);   // repeats the header on every page
        for (String header : headers) {
            PdfPCell cell = new PdfPCell(new Phrase(header, HEADER));
            cell.setBackgroundColor(HEADER_GREY);
            table.addCell(cell);
        }
        for (List<Object> row : rows) {
            for (Object value : row) {
                PdfPCell cell = new PdfPCell(new Phrase(text(value), TEXT));
                cell.setHorizontalAlignment(value instanceof Number ? Element.ALIGN_RIGHT : Element.ALIGN_LEFT);
                table.addCell(cell);
            }
        }
        document.add(table);

        document.close();   // finishes the PDF; without it the file is broken
        return out.toByteArray();
    }

    // An empty cell instead of the word "null"
    private String text(Object value) {
        return value == null ? "" : value.toString();
    }
}
