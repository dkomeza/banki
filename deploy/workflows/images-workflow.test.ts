import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { type Answer, isRecord, REPO, workflowHarness, writes } from "./workflow-harness";

// The images workflow, read from .github/workflows the way GitHub reads it.
// dkomeza/dockolin's shared workflow builds the images and has its own tests;
// these check how banki calls it, and the edge job, whose script runs here
// under bash against a fake `gh` that answers from fixtures and records every
// call (ADR-0017, ADR-0038).

const { workflow, job, stepsOf, step, script, runStep } = workflowHarness("images.yml");

const DOCKOLIN_V1_0_0 = "27dab305a3ebb97a2c40230b816d8d29ff10879b";
const SHA = "a".repeat(40);
const OTHER_SHA = "b".repeat(40);
const digest = (char: string) => `sha256:${char.repeat(64)}`;
const API_INDEX = digest("5");
const WEB_INDEX = digest("6");
const DIGESTS = JSON.stringify({ api: API_INDEX, web: WEB_INDEX });
const byName = (a: string, b: string) => a.localeCompare(b);

const EDGE = `GET repos/${REPO}/deployments?environment=edge&per_page=100`;
const compare = (base: string, head: string) => `GET repos/${REPO}/compare/${base}...${head}`;
const edgeDeployment = (id: number, sha: string, createdAt: string) => ({
  id,
  sha,
  created_at: createdAt,
  payload: { sha, api: API_INDEX, web: WEB_INDEX },
});

describe("the Edge Deployment", () => {
  const create = (fixtures: Record<string, Answer>, env: Record<string, string> = {}) =>
    runStep(
      "edge",
      "create",
      { SHA, DIGESTS, ...env },
      { [`POST repos/${REPO}/deployments`]: { id: 777 }, ...fixtures },
    );
  const created = [
    {
      method: "POST",
      path: `repos/${REPO}/deployments`,
      body: {
        ref: SHA,
        environment: "edge",
        payload: { sha: SHA, api: API_INDEX, web: WEB_INDEX },
        description: "Edge aaaaaaa",
        required_contexts: [],
        auto_merge: false,
        transient_environment: false,
        production_environment: false,
      },
    },
    {
      method: "POST",
      path: `repos/${REPO}/deployments/777/statuses`,
      body: { state: "queued", description: "waiting for the agent", auto_inactive: false },
    },
  ];

  test("is created for the commit with the shared workflow's index digests, queued, when Edge has none", async () => {
    const result = await create({ [EDGE]: [] });

    expect(result.exitCode).toBe(0);
    expect(writes(result.calls)).toEqual(created);
    expect(result.output).toBe("deployment=777\n");
  });

  test("is created again for the same commit, which redeploys the same images", async () => {
    const result = await create({ [EDGE]: [edgeDeployment(5, SHA, "2026-10-20T10:00:00Z")] });

    expect(result.exitCode).toBe(0);
    expect(writes(result.calls)).toEqual(created);
  });

  test("is created when the newest Deployment's commit is an ancestor", async () => {
    const result = await create({
      [EDGE]: [edgeDeployment(5, OTHER_SHA, "2026-10-20T10:00:00Z")],
      [compare(SHA, OTHER_SHA)]: { status: "behind" },
    });

    expect(result.exitCode).toBe(0);
    expect(writes(result.calls)).toEqual(created);
  });

  test("is created when the newest Deployment's commit has diverged", async () => {
    const result = await create({
      [EDGE]: [edgeDeployment(5, OTHER_SHA, "2026-10-20T10:00:00Z")],
      [compare(SHA, OTHER_SHA)]: { status: "diverged" },
    });

    expect(result.exitCode).toBe(0);
    expect(writes(result.calls)).toEqual(created);
  });

  test("is never created when the newest Deployment's commit is a descendant", async () => {
    const result = await create({
      [EDGE]: [
        edgeDeployment(4, SHA, "2026-10-20T09:00:00Z"),
        edgeDeployment(5, OTHER_SHA, "2026-10-20T10:00:00Z"),
      ],
      [compare(SHA, OTHER_SHA)]: { status: "ahead" },
    });

    expect(result.exitCode).toBe(0);
    expect(result.out).toContain(`a descendant of ${SHA}: this build finished out of order`);
    expect(writes(result.calls)).toEqual([]);
    expect(result.output).toBe("");
  });

  test("compares with the newest Deployment only", async () => {
    const result = await create({
      [EDGE]: [
        edgeDeployment(6, OTHER_SHA, "2026-10-20T09:00:00Z"),
        edgeDeployment(7, SHA, "2026-10-20T11:00:00Z"),
      ],
    });

    expect(result.exitCode).toBe(0);
    expect(result.calls.map((call) => call.path)).not.toContain(
      `repos/${REPO}/compare/${SHA}...${OTHER_SHA}`,
    );
    expect(writes(result.calls)).toEqual(created);
  });

  test("fails, creating nothing, when the commits can't be compared", async () => {
    const result = await create({ [EDGE]: [edgeDeployment(5, OTHER_SHA, "2026-10-20T10:00:00Z")] });

    expect(result.exitCode).not.toBe(0);
    expect(writes(result.calls)).toEqual([]);
  });

  test("fails, creating nothing, without both index digests", async () => {
    for (const digests of [
      "",
      "not json",
      "{}",
      JSON.stringify({ api: API_INDEX }),
      JSON.stringify({ api: API_INDEX, web: "sha256:abc" }),
      JSON.stringify({ api: API_INDEX, web: WEB_INDEX.toUpperCase() }),
    ]) {
      const result = await create({ [EDGE]: [] }, { DIGESTS: digests });

      expect(result.exitCode).toBe(1);
      expect(result.out).toContain("the images workflow gave no index digest of api and web");
      expect(result.calls).toEqual([]);
    }
  });

  test("never moves an image tag", async () => {
    const result = await create({ [EDGE]: [] });

    expect(result.docker).toEqual([]);
    expect(stepsOf("edge").map((each) => each.id)).toEqual(["create"]);
  });
});

describe("the workflow", () => {
  test("runs on a same-repo pull request's pushes and closing, every push to main, daily and on a dispatch", () => {
    expect(workflow.on.pull_request).toEqual({
      types: ["opened", "synchronize", "reopened", "closed"],
    });
    expect(workflow.on.push).toEqual({ branches: ["main"] });
    expect(workflow.on.schedule).toEqual([{ cron: expect.any(String) }]);
    expect("workflow_dispatch" in workflow.on).toBe(true);
  });

  test("calls dockolin's shared workflow at v1.0.0's full SHA, with the tag in a comment", () => {
    expect(job("images").uses).toBe(
      `dkomeza/dockolin/.github/workflows/images.yml@${DOCKOLIN_V1_0_0}`,
    );
    const source = readFileSync(
      join(import.meta.dir, "..", "..", ".github", "workflows", "images.yml"),
      "utf8",
    );
    expect(source).toContain(
      `uses: dkomeza/dockolin/.github/workflows/images.yml@${DOCKOLIN_V1_0_0} # v1.0.0\n`,
    );
  });

  test("builds the api with its commit and the web, main's for both platforms", () => {
    const services: unknown = JSON.parse(String(job("images").with?.services));
    expect(services).toEqual({
      api: {
        image: "ghcr.io/dkomeza/banki-api",
        dockerfile: "apps/api/Dockerfile",
        "commit-arg": "COMMIT",
      },
      web: { image: "ghcr.io/dkomeza/banki-web", dockerfile: "apps/web/Dockerfile" },
    });
    expect(job("images").with?.platforms).toBe("linux/amd64,linux/arm64");
  });

  test("builds exactly the services and images of .dockolin/deploy.yaml, which the edge job deploys", () => {
    const built: unknown = JSON.parse(String(job("images").with?.services));
    const deployConfig: unknown = Bun.YAML.parse(
      readFileSync(join(import.meta.dir, "..", "..", ".dockolin", "deploy.yaml"), "utf8"),
    );
    /** Each service as `<name> <image>`, sorted. */
    const imagesOf = (services: unknown): string[] =>
      isRecord(services)
        ? Object.entries(services)
            .map(([name, service]) => `${name} ${isRecord(service) ? String(service.image) : ""}`)
            .toSorted(byName)
        : [];
    const deployed = imagesOf(isRecord(deployConfig) ? deployConfig.services : undefined);

    expect(deployed.length).toBeGreaterThan(0);
    expect(imagesOf(built)).toEqual(deployed);

    // The digests the edge job reads, and so the payload's images, are those services.
    const read = [
      ...script("edge", "create").matchAll(/jq -r '\.(\w+) \/\/ empty' <<<"\$DIGESTS"/g),
    ]
      .map((match) => String(match[1]))
      .toSorted(byName);
    expect(read).toEqual(deployed.map((each) => each.slice(0, each.indexOf(" "))));
  });

  test("creates the Edge Deployment after a main build only, from the shared workflow's digests", () => {
    expect(job("edge").needs).toBe("images");
    expect(job("edge").if).toBe("github.event_name == 'push' && github.ref == 'refs/heads/main'");
    expect(job("edge").env).toMatchObject({
      SHA: "${{ github.sha }}",
      DIGESTS: "${{ needs.images.outputs.digests }}",
    });
  });

  test("cancels a pull request's build on its next push, and never a main build, one run per commit", () => {
    const { group, "cancel-in-progress": cancel } = workflow.concurrency;
    expect(group).toBe(
      "${{ github.event_name == 'pull_request' && format('images-pr-{0}', github.event.pull_request.number) || github.event_name == 'push' && format('images-main-{0}', github.sha) || 'images-sweep' }}",
    );
    expect(cancel).toBe("${{ github.event_name == 'pull_request' }}");
  });

  test("gives each job only the permissions it needs", () => {
    expect(workflow.permissions).toEqual({});
    expect(job("images").permissions).toEqual({
      contents: "read",
      packages: "write",
      "pull-requests": "read",
    });
    expect(job("edge").permissions).toEqual({ contents: "read", deployments: "write" });
  });

  test("never puts an expression into a script", () => {
    for (const name of Object.keys(workflow.jobs)) {
      for (const each of stepsOf(name)) expect(each.run ?? "").not.toContain("${{");
    }
    expect(step("edge", "create").env).toBeUndefined();
  });
});
