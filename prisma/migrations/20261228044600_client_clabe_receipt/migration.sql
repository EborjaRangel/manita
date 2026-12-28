ALTER TABLE "clients" ADD COLUMN "clabe" CHAR(18);

ALTER TABLE "disbursements" ADD COLUMN "client_clabe" CHAR(18);
ALTER TABLE "disbursements" ADD COLUMN "receipt_mime_type" TEXT;
ALTER TABLE "disbursements" ADD COLUMN "receipt_bytes" BYTEA;
