import { expect, test } from "bun:test";
import { canonicalJson, sha256Hex } from "./canonical";

test("canonicalJson sorts object keys at every level", () => {
  expect(canonicalJson({ b: 1, a: { d: 2, c: 3 } })).toBe(
    '{"a":{"c":3,"d":2},"b":1}',
  );
});

test("canonicalJson keeps array order", () => {
  expect(canonicalJson({ items: ["b", "a"] })).toBe('{"items":["b","a"]}');
});

test("sha256Hex is stable and changes when body changes", async () => {
  const a = await sha256Hex('{"v":1}');
  const b = await sha256Hex('{"v":1}');
  const c = await sha256Hex('{"v":2}');
  expect(a).toBe(b);
  expect(a).toMatch(/^[0-9a-f]{64}$/);
  expect(a).not.toBe(c);
});