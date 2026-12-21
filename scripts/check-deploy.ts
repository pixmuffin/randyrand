import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export function deployProblems(opts: {
  hasDrawFunction: boolean;
  wranglerToml: string;
}): string[] {
  const problems: string[] = [];
  if (!opts.hasDrawFunction) {
    problems.push(
      "functions/api/draw.ts not found. Create the symlink from the repo root: ln -sf packages/web/functions functions",
    );
  }
  if (/database_id\s*=\s*"local-randyrand-receipts"/.test(opts.wranglerToml)) {
    problems.push(
      'wrangler.toml still has database_id = "local-randyrand-receipts". Run `bunx wrangler d1 create randyrand-receipts` and paste the real id.',
    );
  }
  return problems;
}

if (import.meta.main) {
  const root = join(import.meta.dir, "..");
  const problems = deployProblems({
    hasDrawFunction: existsSync(join(root, "functions/api/draw.ts")),
    wranglerToml: readFileSync(join(root, "wrangler.toml"), "utf8"),
  });
  if (problems.length > 0) {
    for (const p of problems) console.error(`deploy check failed: ${p}`);
    process.exit(1);
  }
}
