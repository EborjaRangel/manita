import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { canRequestLoan, penaltyAmount, quoteLoan } from "./loan-rules";

describe("loan rules", () => {
  it("charges 5% per month of the term", () => {
    const oneMonth = quoteLoan({
      principal: 2000,
      termMonths: 1,
      installmentCount: 1,
      startDate: "2026-01-15",
    });
    const twoMonths = quoteLoan({
      principal: 2000,
      termMonths: 2,
      installmentCount: 4,
      startDate: "2026-01-15",
    });

    assert.equal(oneMonth.interestAmount, 100);
    assert.equal(oneMonth.totalDue, 2100);
    assert.equal(twoMonths.interestAmount, 200);
    assert.equal(twoMonths.totalDue, 2200);
    assert.equal(twoMonths.installments.length, 4);
    assert.equal(twoMonths.dueDate, "2026-03-15");
    assert.equal(twoMonths.installments.at(-1)?.dueDate, "2026-03-15");
  });

  it("blocks a new loan when principal would exceed 2000 or a payment is overdue", () => {
    assert.equal(canRequestLoan({ principal: 500, openPrincipal: 1500, hasOverdueInstallment: false }).ok, true);
    assert.equal(canRequestLoan({ principal: 500, openPrincipal: 1600, hasOverdueInstallment: false }).ok, false);
    assert.equal(canRequestLoan({ principal: 500, openPrincipal: 0, hasOverdueInstallment: true }).ok, false);
  });

  it("applies a 10% penalty on principal", () => {
    assert.equal(penaltyAmount(2000), 200);
    assert.equal(penaltyAmount(500), 50);
  });
});
