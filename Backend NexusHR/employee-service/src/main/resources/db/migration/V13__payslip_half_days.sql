-- Half days lose half a day's pay. Old payslips keep 0: they were paid in full.
ALTER TABLE payslips ADD COLUMN half_days INTEGER NOT NULL DEFAULT 0;
