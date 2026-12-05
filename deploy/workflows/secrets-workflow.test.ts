import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DOCKOLIN_RELEASE } from "./dockolin-release";
import { isRecord, workflowHarness } from "./workflow-harness";

// The secrets workflow, read from .github/workflows the way GitHub reads it.
// dkomeza/dockolin's shared workflow encrypts the secrets and has its own
// tests; these check how banki calls it (ADR-0038).

const { workflow, job } = workflowHarness("secrets.yml");
const root = join(import.meta.dir, "..", "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

/** Every `{ secret: NAME }` in a parsed deploy config, sorted. */
function secretNames(value: unknown): string[] {
  const names = new Set<string>();
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) node.forEach(walk);
    else if (isRecord(node)) {
      if (typeof node.secret === "string" && Object.keys(node).length === 1) names.add(node.secret);
      else Object.values(node).forEach(walk);
    }
  };
  walk(value);
  return [...names].toSorted((a, b) => a.localeCompare(b));
}

describe("the secrets workflow", () => {
  test("runs on a dispatch, and on a push to main that changes the deploy config", () => {
    expect(workflow.on.push).toEqual({ branches: ["main"], paths: [".dockolin/deploy.yaml"] });
    expect("workflow_dispatch" in workflow.on).toBe(true);
    expect(Object.keys(workflow.on).toSorted()).toEqual(["push", "workflow_dispatch"]);
  });

  test("runs one at a time, never cancelling one", () => {
    expect(workflow.concurrency).toEqual({
      group: "dockolin-secrets",
      "cancel-in-progress": false,
    });
  });

  test("calls dockolin's shared workflow at the Release images.yml pins, with the tag in a comment", () => {
    const { sha, tag } = DOCKOLIN_RELEASE;
    expect(job("secrets").uses).toBe(`dkomeza/dockolin/.github/workflows/secrets.yml@${sha}`);
    expect(read(".github/workflows/secrets.yml")).toContain(
      `uses: dkomeza/dockolin/.github/workflows/secrets.yml@${sha} # ${tag}\n`,
    );
  });

  test("grants only what its pull request needs, and nothing at the top", () => {
    expect(workflow.permissions).toEqual({});
    expect(job("secrets").permissions).toEqual({ contents: "write", "pull-requests": "write" });
  });

  test("encrypts to an age recipient, with the repo's secrets inherited", () => {
    expect(String(job("secrets").with?.recipient)).toMatch(/^age1[02-9ac-hj-np-z]{58}$/);
    expect(job("secrets").secrets).toBe("inherit");
  });

  test("the deploy config names exactly banki's four seed secrets", () => {
    expect(secretNames(Bun.YAML.parse(read(".dockolin/deploy.yaml")))).toEqual([
      "BANKI_EDGE_EMAIL",
      "BANKI_EDGE_PASSWORD",
      "BANKI_PREVIEW_EMAIL",
      "BANKI_PREVIEW_PASSWORD",
    ]);
  });
});
