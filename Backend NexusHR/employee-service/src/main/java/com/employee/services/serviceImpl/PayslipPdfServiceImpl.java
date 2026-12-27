package com.employee.services.serviceImpl;

import com.employee.domain.entity.Employee;
import com.employee.domain.entity.PayrollRun;
import com.employee.domain.entity.Payslip;
import com.employee.services.service.PayslipPdfService;
import com.lowagie.text.Document;
import com.lowagie.text.DocumentException;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.Rectangle;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.text.DecimalFormat;
import java.time.Month;
import java.time.format.DateTimeFormatter;
import java.time.format.TextStyle;
import java.util.Locale;

// Turns one saved Payslip row into a one-page PDF.
// It only DRAWS. It does not calculate money and does not check security
// (PayrollServiceImpl does the security check before calling it).
@Service
public class PayslipPdfServiceImpl implements PayslipPdfService {

    // Fonts: Helvetica is built into every PDF reader, so we don't need to ship font files
    private static final Color GREY = new Color(90, 90, 90);
    private static final Color LINE = new Color(210, 210, 210);
    private static final Font TITLE = new Font(Font.HELVETICA, 20, Font.BOLD);
    private static final Font SUBTITLE = new Font(Font.HELVETICA, 12, Font.NORMAL, GREY);
    private static final Font LABEL = new Font(Font.HELVETICA, 9, Font.NORMAL, GREY);
    private static final Font VALUE = new Font(Font.HELVETICA, 10, Font.NORMAL);
    private static final Font BOLD = new Font(Font.HELVETICA, 10, Font.BOLD);
    private static final Font NET = new Font(Font.HELVETICA, 14, Font.BOLD);
    private static final Font NOTE = new Font(Font.HELVETICA, 8, Font.ITALIC, GREY);

    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.ENGLISH);

    @Override
    public byte[] createPdf(Payslip payslip) {
        Employee employee = payslip.getEmployee();
        PayrollRun run = payslip.getPayrollRun();

        // The PDF is written into memory (ByteArrayOutputStream), not into a file on disk
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        Document document = new Document(PageSize.A4, 40, 40, 40, 40);   // A4 page, 40pt margins

        try {
            PdfWriter.getInstance(document, out);
            document.open();

            // 1. Header
            Paragraph company = new Paragraph("NexusHR", TITLE);
            company.setAlignment(Element.ALIGN_CENTER);
            document.add(company);

            Paragraph period = new Paragraph("Payslip for " + monthName(run), SUBTITLE);
            period.setAlignment(Element.ALIGN_CENTER);
            period.setSpacingAfter(16);
            document.add(period);

            // 2. Employee details: 4 columns -> label, value, label, value
            PdfPTable details = new PdfPTable(4);
            details.setWidthPercentage(100);
            details.setWidths(new float[]{1.2f, 2f, 1.2f, 2f});
            addDetail(details, "Employee", employee.getFirstName() + " " + employee.getLastName());
            addDetail(details, "Code", employee.getEmployeeCode());
            addDetail(details, "Designation", orDash(employee.getDesignation()));
            addDetail(details, "Department", employee.getDepartment() == null ? "—" : employee.getDepartment().getName());
            addDetail(details, "Joined", employee.getJoiningDate() == null ? "—" : employee.getJoiningDate().format(DATE));
            addDetail(details, "Days", payslip.getWorkingDays() + " working · " + payslip.getAbsentDays()
                    + " absent · " + payslip.getHalfDays() + " half");
            details.setSpacingAfter(16);
            document.add(details);

            // 3. Earnings
            PdfPTable earnings = moneyTable("EARNINGS");
            addMoneyRow(earnings, "Basic", payslip.getBasic(), VALUE);
            addMoneyRow(earnings, "HRA", payslip.getHra(), VALUE);
            addMoneyRow(earnings, "Allowances", payslip.getAllowances(), VALUE);
            addMoneyRow(earnings, "Gross earnings", payslip.getGrossEarnings(), BOLD);
            addMoneyRow(earnings, "Loss of pay (absent / half days)", payslip.getLossOfPay().negate(), VALUE);
            addMoneyRow(earnings, "Gross pay", payslip.getGrossPay(), BOLD);
            earnings.setSpacingAfter(12);
            document.add(earnings);

            // 4. Deductions
            PdfPTable deductions = moneyTable("DEDUCTIONS");
            addMoneyRow(deductions, "Provident fund (PF)", payslip.getPf(), VALUE);
            addMoneyRow(deductions, "Professional tax", payslip.getProfessionalTax(), VALUE);
            addMoneyRow(deductions, "TDS (income tax)", payslip.getTds(), VALUE);
            addMoneyRow(deductions, "Total deductions", payslip.getTotalDeductions(), BOLD);
            deductions.setSpacingAfter(16);
            document.add(deductions);

            // 5. Net pay, the most important number, big and bold
            PdfPTable net = new PdfPTable(2);
            net.setWidthPercentage(100);
            net.addCell(cell("NET PAY", NET, Element.ALIGN_LEFT, Rectangle.TOP | Rectangle.BOTTOM));
            net.addCell(cell("Rs. " + money(payslip.getNetPay()), NET, Element.ALIGN_RIGHT, Rectangle.TOP | Rectangle.BOTTOM));
            net.setSpacingAfter(24);
            document.add(net);

            // 6. Footer
            document.add(new Paragraph(
                    "This is a system-generated payslip and does not need a signature.", NOTE));

        } catch (DocumentException e) {
            throw new IllegalStateException("Could not create the payslip PDF", e);
        } finally {
            if (document.isOpen()) {
                document.close();          // close() finishes the PDF; without it the file is broken
            }
        }
        return out.toByteArray();
    }

    // ---------- small helpers ----------

    private PdfPTable moneyTable(String heading) throws DocumentException {
        PdfPTable table = new PdfPTable(2);
        table.setWidthPercentage(100);
        table.setWidths(new float[]{3f, 1f});
        table.addCell(cell(heading, LABEL, Element.ALIGN_LEFT, Rectangle.BOTTOM));
        table.addCell(cell("Rs.", LABEL, Element.ALIGN_RIGHT, Rectangle.BOTTOM));
        return table;
    }

    private void addMoneyRow(PdfPTable table, String label, BigDecimal amount, Font font) {
        table.addCell(cell(label, font, Element.ALIGN_LEFT, Rectangle.NO_BORDER));
        table.addCell(cell(money(amount), font, Element.ALIGN_RIGHT, Rectangle.NO_BORDER));
    }

    private void addDetail(PdfPTable table, String label, String value) {
        table.addCell(cell(label, LABEL, Element.ALIGN_LEFT, Rectangle.NO_BORDER));
        table.addCell(cell(value, VALUE, Element.ALIGN_LEFT, Rectangle.NO_BORDER));
    }

    private PdfPCell cell(String text, Font font, int align, int border) {
        PdfPCell cell = new PdfPCell(new Phrase(text, font));
        cell.setHorizontalAlignment(align);
        cell.setBorder(border);
        cell.setBorderColor(LINE);
        cell.setPaddingTop(5);
        cell.setPaddingBottom(5);
        return cell;
    }

    // 11304.5 -> "11,304.50". A null amount prints as 0.00 so the PDF never crashes.
    private String money(BigDecimal amount) {
        return new DecimalFormat("#,##0.00").format(amount == null ? BigDecimal.ZERO : amount);
    }

    // year 2026, month 11 -> "November 2026"
    private String monthName(PayrollRun run) {
        return Month.of(run.getMonth()).getDisplayName(TextStyle.FULL, Locale.ENGLISH) + " " + run.getYear();
    }

    private String orDash(String value) {
        return (value == null || value.isBlank()) ? "—" : value;
    }
}