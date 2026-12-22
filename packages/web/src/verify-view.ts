import type { StoredBody } from "../../worker/src/canonical";
import { COPY, formatDrawResult, modeLabel } from "./copy";
import type { VerifyFail } from "./verify";

export const VERIFY_FAIL_MESSAGES: Record<VerifyFail["reason"], string> = {
  "not-found": "This check code was not found, or it has expired.",
  "hash-mismatch": "This result does not match the check code.",
  "bad-signature": "This result could not be confirmed.",
  "bad-hash": "Enter the full check code.",
  unavailable: "This result cannot be checked at the moment. Try again later.",
};

function formatOrder(
  order: { draw: number; name: string; prize?: string; checkCode?: string }[],
): string[] {
  return order.map((entry) => {
    const prize = entry.prize ? ` — ${entry.prize}` : "";
    const code = entry.checkCode ? ` (${entry.checkCode})` : "";
    return `${entry.draw}. ${entry.name}${prize}${code}`;
  });
}

export function formatVerifySuccessView(body: StoredBody, checkCode: string) {
  if ("kind" in body && body.kind === "session") {
    return {
      headline: COPY.verifySessionValid,
      result: body.order.map((entry) => entry.name).join(", "),
      date: new Date(body.issuedAt).toLocaleString(),
      order: formatOrder(body.order),
      technical: [
        "Mode: Raffle",
        `Order: ${JSON.stringify(body.order)}`,
        `Check code: ${checkCode}`,
        `Issued: ${body.issuedAt}`,
        `Expires: ${body.expiresAt}`,
        "Check outcome: valid",
      ],
    };
  }

  if ("kind" in body && body.kind === "draw") {
    const prize = body.result.prize ? ` — ${body.result.prize}` : "";
    return {
      headline: COPY.verifyValid,
      result: `${body.result.item}${prize}`,
      date: new Date(body.issuedAt).toLocaleString(),
      order: formatOrder(body.order),
      technical: [
        `Mode: ${modeLabel(body.mode)}`,
        `Inputs: ${JSON.stringify(body.inputs)}`,
        `Result: ${JSON.stringify(body.result)}`,
        `Order: ${JSON.stringify(body.order)}`,
        `Check code: ${checkCode}`,
        `Issued: ${body.issuedAt}`,
        `Expires: ${body.expiresAt}`,
        "Check outcome: valid",
      ],
    };
  }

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
