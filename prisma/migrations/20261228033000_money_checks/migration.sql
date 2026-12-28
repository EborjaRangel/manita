ALTER TABLE "loans"
  ADD CONSTRAINT "loans_principal_range" CHECK ("principal" >= 500 AND "principal" <= 2000),
  ADD CONSTRAINT "loans_term_range" CHECK ("term_months" >= 1 AND "term_months" <= 2),
  ADD CONSTRAINT "loans_installments_range" CHECK ("installment_count" >= 1 AND "installment_count" <= 4);

ALTER TABLE "clients"
  ADD CONSTRAINT "clients_curp_len" CHECK (char_length("curp") = 18);

ALTER TABLE "bank_accounts"
  ADD CONSTRAINT "bank_accounts_clabe_len" CHECK (char_length("clabe") = 18);
