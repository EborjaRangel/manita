import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { issueIneProof, verifyIneProof } from "./ineProof";

process.env.AUTH_SECRET = "test-secret-for-ine-proof";

describe("ine proof", () => {
  it("accepts the same image before it expires", () => {
    const image = Buffer.from("ine-photo");
    const proof = issueIneProof(image, 1_000);
    assert.equal(verifyIneProof(image, proof, 1_500), true);
  });

  it("rejects a different image or an expired proof", () => {
    const image = Buffer.from("ine-photo");
    const proof = issueIneProof(image, 1_000);
    assert.equal(verifyIneProof(Buffer.from("otra-foto"), proof, 1_500), false);
    assert.equal(verifyIneProof(image, proof, 1_000 + 31 * 60 * 1000), false);
  });
});
