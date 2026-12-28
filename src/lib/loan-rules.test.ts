import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { canRequestLoan, defaultInstallmentDays, penaltyAmount, quoteLoan } from "./loan-rules";

describe("loan rules", () => {
  it("charges 5% per month of the term", () => {
    const oneMonth = quoteLoan({
      principal: 2000,
      termDays: 30,
      installmentCount: 1,
      startDate: "2026-01-15",
    });
    const twoMonths = quoteLoan({
      principal: 2000,
      termDays: 60,
      installmentCount: 4,
      installmentDays: [15, 30, 45, 60],
      startDate: "2026-01-15",
    });
    const halfMonth = quoteLoan({
      principal: 2000,
      termDays: 15,
      installmentCount: 1,
      startDate: "2026-01-15",
    });

    assert.equal(oneMonth.interestAmount, 100);
    assert.equal(oneMonth.totalDue, 2100);
    assert.equal(twoMonths.interestAmount, 200);
    assert.equal(twoMonths.totalDue, 2200);
    assert.equal(halfMonth.interestAmount, 50);
    assert.equal(twoMonths.installments.length, 4);
    assert.equal(twoMonths.dueDate, "2026-03-16");
    assert.equal(twoMonths.installments.at(-1)?.dueDate, "2026-03-16");
    assert.deepEqual(twoMonths.installmentDays, [15, 30, 45, 60]);
  });

  it("prorates payment dates and amounts from today to the chosen date", () => {
    assert.deepEqual(defaultInstallmentDays(45, 2), [23, 45]);
    const quote = quoteLoan({
      principal: 500,
      termDays: 45,
      installmentCount: 2,
      startDate: "2026-12-27",
    });

    assert.equal(quote.interestAmount, 37.5);
    assert.equal(quote.totalDue, 537.5);
    assert.deepEqual(quote.installmentDays, [23, 45]);
    assert.equal(quote.installments[0]?.dueDate, "2027-01-19");
    assert.equal(quote.installments[1]?.dueDate, "2027-02-10");
    assert.equal(quote.installments[0]?.amount, 274.72);
    assert.equal(quote.installments[1]?.amount, 262.78);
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
