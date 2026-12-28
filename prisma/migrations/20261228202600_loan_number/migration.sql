CREATE SEQUENCE "loan_number_seq";

ALTER TABLE "loans" ADD COLUMN "loan_number" INTEGER;

WITH ordered AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      ORDER BY COALESCE(disbursed_at, created_at::date), created_at, id
    ) AS n
  FROM "loans"
  WHERE status IN ('ACTIVO', 'VENCIDO', 'LIQUIDADO')
)
UPDATE "loans" AS loan
SET loan_number = ordered.n
FROM ordered
WHERE loan.id = ordered.id;

SELECT setval(
  'loan_number_seq',
  COALESCE((SELECT MAX(loan_number) FROM "loans"), 0) + 1,
  false
);

CREATE UNIQUE INDEX "loans_loan_number_key" ON "loans"("loan_number");
