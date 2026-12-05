import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isRecord } from "./workflow-harness";

// banki's deploy config, .dockolin/deploy.yaml, as parsed YAML. dockolin's
// agent validates the whole of it; these check banki's lifecycle phases
// (dkomeza/dockolin's docs/deploy-config.md, § Lifecycle phases).

const config: unknown = Bun.YAML.parse(
  readFileSync(join(import.meta.dir, "..", "..", ".dockolin", "deploy.yaml"), "utf8"),
);

function record(value: unknown): Record<string, unknown> {
  if (!isRecord(value)) throw new Error(`Not a mapping: ${JSON.stringify(value)}`);
  return value;
}

function list(value: unknown): unknown[] {
  if (!Array.isArray(value)) throw new Error(`Not a list: ${JSON.stringify(value)}`);
  return value;
}

const previews = record(record(config).previews);
const environments = list(record(record(config).longLived).environments).map(record);
const environment = (name: string) => {
  const found = environments.find((env) => env.name === name);
  if (found === undefined) throw new Error(`No ${name} environment`);
  return found;
};

/** Every place a deploy runs lifecycle phases: the Previews, then each environment. */
const places = [
  { place: "previews", phases: previews },
  ...environments.map((env) => ({ place: String(env.name), phases: env })),
];

const MIGRATE = [{ name: "migrate", service: "api", command: ["bun", "run", "banki", "migrate"] }];

/** The names of a phase's commands, in order. */
const names = (phase: unknown) => list(phase).map((command) => record(command).name);

describe("the deploy config", () => {
  test.each(places)("$place migrates the database before it starts", ({ phases }) => {
    expect(phases.beforeStart).toEqual(MIGRATE);
  });

  test("Previews and Edge set up and seed a fresh database, and Production starts empty", () => {
    expect(names(previews.firstBoot)).toEqual(["setup", "seed"]);
    expect(names(environment("edge").firstBoot)).toEqual(["setup", "seed"]);
    expect("firstBoot" in environment("production")).toBe(false);
  });

  test.each(places)("$place has no seed, which dockolin refuses", ({ phases }) => {
    expect("seed" in phases).toBe(false);
  });
});
