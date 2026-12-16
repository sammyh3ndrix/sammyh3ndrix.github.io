// Static checks: no browser, no dependencies. Run with: npm test
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

const root = new URL("../", import.meta.url);
const read = (f) => readFileSync(new URL(f, root), "utf8");
const files = readdirSync(root);
const pages = files.filter((f) => f.endsWith(".html"));
const scripts = files.filter((f) => f.endsWith(".js"));
const html = Object.fromEntries(pages.map((p) => [p, read(p).replace(/<!--[\s\S]*?-->/g, "")]));
const all = (text, re) => [...text.matchAll(re)].map((m) => m[1]);

for (const page of pages) {
  test(`${page}: local links, files and #anchors exist`, () => {
    for (const ref of all(html[page], /\s(?:href|src)="([^"]+)"/g)) {
      if (/^(https?:|mailto:|data:)/.test(ref)) continue;
      const [path, anchor] = ref.split("#");
      const file = path.split("?")[0] || page;
      assert.ok(existsSync(new URL(file, root)), `${ref} points to a missing file`);
      if (anchor) {
        assert.ok(html[file]?.includes(`id="${anchor}"`), `${ref} points to a missing section`);
      }
    }
  });

  test(`${page}: has a title, description and language, and no repeated ids`, () => {
    assert.match(html[page], /<title>[^<]+<\/title>/);
    assert.match(html[page], /<meta name="description" content="[^"]+"/);
    assert.match(html[page], /<html lang="/);
    const ids = all(html[page], /\sid="([^"]+)"/g);
    assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
  });

  test(`${page}: images have alt text`, () => {
    for (const [tag] of html[page].matchAll(/<img\b[^>]*>/g)) assert.match(tag, /\salt="/, tag);
  });

  test(`${page}: new-tab links use rel="noopener"`, () => {
    for (const [tag] of html[page].matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)) {
      assert.match(tag, /rel="[^"]*noopener/, tag);
    }
  });
}

test("every page uses the same ?v= number", () => {
  const versions = pages.flatMap((p) => all(html[p], /\?v=(\d+)"/g));
  assert.equal(new Set(versions).size, 1, `found versions ${[...new Set(versions)]}`);
});

test("no em dashes in the site copy", () => {
  for (const f of [...pages, "projects.js"]) {
    assert.ok(!/—|&mdash;/.test(html[f] ?? read(f)), `${f} has an em dash`);
  }
});

test("scripts parse", () => {
  for (const f of scripts) execFileSync(process.execPath, ["--check", f], { cwd: root });
});

test("activity data is complete", () => {
  const { total, weeks } = JSON.parse(read("data/activity.json"));
  assert.ok(Number.isInteger(total) && weeks.length >= 52);
  for (const w of weeks) assert.ok(/^\d{4}-\d\d-\d\d$/.test(w.start) && w.count >= 0);
});
