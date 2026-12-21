import type { ReceiptBody } from "../../worker/src/canonical";
import { COPY, formatDrawResult, modeLabel } from "./copy";
import type { VerifyFail } from "./verify";

export const VERIFY_FAIL_MESSAGES: Record<VerifyFail["reason"], string> = {
  "not-found": "This check code was not found, or it has expired.",
  "hash-mismatch": "This result does not match the check code.",
  "bad-signature": "This result could not be confirmed.",
  "bad-hash": "Enter the full check code.",
  unavailable: "This result cannot be checked at the moment. Try again later.",
};

export function formatVerifySuccessView(body: ReceiptBody, checkCode: string) {
  return {
    headline: COPY.verifyValid,
    result: formatDrawResult(body.mode, body.result),
    date: new Date(body.issuedAt).toLocaleString(),
    technical: [
      `Mode: ${modeLabel(body.mode)}`,
      `Inputs: ${JSON.stringify(body.inputs)}`,
      `Result: ${JSON.stringify(body.result)}`,
      `Check code: ${checkCode}`,
      `Issued: ${body.issuedAt}`,
      `Expires: ${body.expiresAt}`,
      "Check outcome: valid",
    ],
  };
}

export function formatVerifyFailView(reason: VerifyFail["reason"]) {
  return {
    message: VERIFY_FAIL_MESSAGES[reason],
    technical: [`Check outcome: ${reason}`],
  };
}