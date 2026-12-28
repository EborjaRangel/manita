ALTER TABLE "loans" ADD COLUMN "term_days" INTEGER NOT NULL DEFAULT 30;
ALTER TABLE "loans" ADD COLUMN "installment_days" INTEGER[] NOT NULL DEFAULT ARRAY[]::INTEGER[];

UPDATE "loans" SET "term_days" = "term_months" * 30;

ALTER TABLE "loans"
  ADD CONSTRAINT "loans_term_days_range" CHECK ("term_days" >= 1 AND "term_days" <= 60);
