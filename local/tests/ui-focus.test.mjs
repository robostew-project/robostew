// SPDX-License-Identifier: Apache-2.0
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("non-interactive evidence region has no click outline; keyboard controls retain focus visibility",async()=>{
  const css=await readFile(new URL("../public/styles.css",import.meta.url),"utf8");
  assert.doesNotMatch(css,/\[tabindex=["']-1["']\]:focus/);
  assert.match(css,/#content:focus\s*\{\s*outline:\s*none\s*;/);
  assert.match(css,/a:focus-visible,\s*button:focus-visible/);
  assert.match(css,/#detail-title:focus-visible/);
});
