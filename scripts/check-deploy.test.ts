import { expect, test } from "bun:test";
import { deployProblems } from "./check-deploy";

const goodToml = `name = "randyrand"\n[[d1_databases]]\ndatabase_id = "abc-123"\n`;

test("deployProblems passes with functions present and a real database id", () => {
  expect(deployProblems({ hasDrawFunction: true, wranglerToml: goodToml })).toEqual(
    [],
  );
});

test("deployProblems fails when functions/api/draw.ts is missing", () => {
  const problems = deployProblems({
    hasDrawFunction: false,
    wranglerToml: goodToml,
  });
  expect(problems.join("\n")).toContain("functions/api/draw.ts");
});

test("deployProblems fails on the placeholder database_id", () => {
  const problems = deployProblems({
    hasDrawFunction: true,
    wranglerToml: `database_id = "local-randyrand-receipts"\n`,
  });
  expect(problems.join("\n")).toContain("local-randyrand-receipts");
});
