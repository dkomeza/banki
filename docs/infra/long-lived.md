# Long-lived installations

Beside the Previews, two [Long-lived installations](../../CONTEXT.md) run on the home server ([ADR-0017](../adr/0017-edge-follows-main-and-releases-promote-its-images-to-production.md)): [Edge](../../CONTEXT.md) at `edge.banki.dkomeza.com`, which runs the newest commit of `main`, and [Production](../../CONTEXT.md) at `banki.dkomeza.com`, which runs the newest [Release](releases.md) and holds the User's real data. Unlike a Preview, each keeps its data across deploys and migrates it in place.

The pull agent, [dkomeza/dockolin](https://github.com/dkomeza/dockolin), deploys them as it deploys the Previews ([ADR-0038](../adr/0038-the-pull-agent-lives-in-a-repo-of-its-own.md)). They have a Pangolin site of their own, `banki-long-lived`, with banki's long-lived Newt, on the internal `banki-long-lived` network, which the agent keeps up as part of the `banki-newts` project. The agent makes the site, the Newt and the network, and picks the network's subnet itself ([Each app's subnets](https://github.com/dkomeza/dockolin/blob/main/docs/deploy-config.md#each-apps-subnets)). Edge's and Production's `web` join it; the agent and every Preview never do, so no Preview can reach either of them.

| Path                                | What it is                                                                                                                  |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `.dockolin/deploy.yaml`             | Under `longLived`: the Snapshot strategy, the limits, and the two installations, their phases and `RELEASE` for each        |
| `.github/workflows/secrets.yml`     | Encrypts Edge's Email and Password for the agent ([Setting them up](#setting-them-up))                                      |
| `.dockolin/long-lived.compose.yaml` | The long-lived template: Edge or Production as the Compose project `banki-edge` or `banki-production`, with its data volume |
| `.github/workflows/images.yml`      | Its `edge` job creates Edge's deployment after each `main` build ([Main images](images.md#main-images))                     |
| `.github/workflows/release.yml`     | Creates Production's deployment of a Release ([Releases](releases.md))                                                      |
| `.github/workflows/reset-edge.yml`  | Resets Edge to Seed data ([Resetting Edge](#resetting-edge))                                                                |

## Setting them up

The server side is dockolin's [Adding an app](https://github.com/dkomeza/dockolin/blob/main/docs/adding-an-app.md): with the GitHub App installed on `dkomeza/banki`, the agent makes banki's long-lived Pangolin site and Newt, and the two installations' resources, on that site with SSO off (Banki's own sign-in is the gate): `edge.banki.dkomeza.com` targeting `banki-edge-web-1` and `banki.dkomeza.com` targeting `banki-production-web-1`, both on port `8080` ([Pangolin sites and Newts](https://github.com/dkomeza/dockolin/blob/main/docs/deploy-config.md)). What stays by hand: on Cloudflare, `banki.dkomeza.com` itself needs a DNS record pointing at the VPS, which `*.banki.dkomeza.com` doesn't cover, and the VPS certificate must cover it too.

Edge's Email and Password are the GitHub Actions secrets `BANKI_EDGE_EMAIL` and `BANKI_EDGE_PASSWORD` of `dkomeza/banki` (**Settings → Secrets and variables → Actions**). The agent can't read an Actions secret, so `secrets.yml` encrypts them to the server's key into `.dockolin/secrets.lock.yaml`, in a `chore: update dockolin secrets` pull request; merge it with the admin bypass ([The secrets workflow](https://github.com/dkomeza/dockolin/blob/main/docs/secrets-workflow.md)). Edge's Password is yours to pick, 8 to 128 characters; it can't be the Previews' shared Password, which every Preview can read. The agent decrypts them, in memory only, on Edge's first boot and on each Reset, so a changed secret applies from the next one after its lock is merged. After changing one, run `gh workflow run secrets.yml`: a dispatch encrypts every secret again. Nothing writes an `AUTH_SECRET`: the api makes its own on its first start, in the data volume a Long-lived installation keeps across deploys.

To change Edge's Password while Edge runs, set it in Edge first, which signs out every Edge device, and then change the secret:

```sh
docker exec -i banki-edge-api-1 bun run banki reset-password --password-stdin
```

To change Edge's Email, change `BANKI_EDGE_EMAIL` and merge its new lock, then reset Edge ([Resetting Edge](#resetting-edge)): Banki has no command to change an Email, so Edge takes it only when it's set up again. Production is never reset.

No Preview can take either host: `edge` is a reserved Slug, and the bare `banki.dkomeza.com` is no Slug at all.

## How the agent deploys them

The agent deploys both from a pool of their own, beside the PR and Slug Preview pools ([ADR-0017](../adr/0017-edge-follows-main-and-releases-promote-its-images-to-production.md)): Edge from the `edge` deployments the [images workflow](images.md#main-images) creates, Production from the `production` deployments of [a Release](releases.md). Each deployment's payload is `{ "sha", "api", "web" }`, the commit and its two images' digests; any other payload is marked `failure`, `invalid payload`. Only each installation's newest deployment is ever deployed, and older ones still waiting are marked `inactive`. Edge's deploy goes before Production's, and both before any Preview's; they have no cap, so they never evict a Preview, and no Preview evicts them.

Each installation is the Compose project `banki-edge` or `banki-production`, running the images by digest with the Preview's hardening and the same limits for both (api 512m and 1 CPU, web 128m and half a CPU, in `.dockolin/deploy.yaml`), so Edge runs exactly what Production will. Unlike a Preview it reaches the internet, and only its `web` joins `banki-long-lived`. Its data lives in the volume `banki-edge-data` or `banki-production-data`, outside the project, so no `docker compose down` can remove it. The api generates its `AUTH_SECRET` and encryption key there on its first start, and they persist with the volume.

Production's api runs with `RELEASE=true`, and Edge's never does: the `variables` of each installation in `.dockolin/deploy.yaml` set it. The images are the same, so this is what tells a Release apart: `/api/health` reports `release: true`, and Settings shows the version as `0.3.0`, linking to its Release notes, where Edge shows `0.3.0+<short commit>`, linking to the commit. An api without a commit baked in (`bun run dev`, the `ui` stacks, a self-built `docker compose up`) shows `0.3.0+dev`, unless it is given `RELEASE=true` too.

A deploy, which the deployment shows `in_progress`, `starting <sha>`:

1. **First boot**, when the volume doesn't exist: the agent creates it and pulls the images. It runs the installation's `beforeStart`, `banki migrate` in a one-off `api` container, which creates the database. On Edge it then runs Edge's `firstBoot`, `banki setup` with `BANKI_EDGE_EMAIL` and `BANKI_EDGE_PASSWORD` (the Password on stdin only) and `banki seed`. Production has no `firstBoot`: it starts empty, for your Setup (below).
2. **Any later deploy**: it pulls the new images, stops the running api and web (a few seconds of downtime), and takes a **Snapshot** of `banki.db` with `VACUUM INTO`, so the Snapshot holds every write the old version made. Then it runs `beforeStart`, `banki migrate` on the new images, which migrates the data in place.
3. It starts the new images, whose api finds nothing left to migrate, then checks that `/api/health` through `web` reports the deployment's commit.
4. On success, the deployment shows `success`, `deployed <sha>`, linking to `https://edge.banki.dkomeza.com` or `https://banki.dkomeza.com`. The installation's Snapshots beyond the newest five are removed.

Snapshots live in the data volume itself, as `snapshots/<deployment ID>.db`; uploads and the key files stay in place. They are not off-site backups. How the agent takes, restores and prunes them is dockolin's [Snapshots](https://github.com/dkomeza/dockolin/blob/main/docs/deploy-config.md#snapshots).

## When a Long-lived deploy fails

The deployment shows `failure` with a short reason, and the agent's log has the details (`docker compose -f agent.compose.yaml logs agent | grep banki-edge`, or `banki-production`, from dockolin's clone; the installation's own with `docker compose -p banki-edge logs`):

- **`<reason>, rolled back to <sha>`**: the agent stopped the new images, restored the Snapshot over `banki.db`, and started the previous images, which passed the health check. The installation runs the previous version, with the data as it was before the deploy.
- **`<reason>, restore failed, stopped`** or **`<reason>, rollback failed, stopped`**: the restore, or the previous images, failed too, or there was no `success` deployment to roll back to. Both services are left stopped, so nothing writes to the data until you step in, and the Snapshot stays in the volume, as `snapshots/<deployment ID>.db`. Every later deploy stops too until you clear the restore's mark ([When a restore fails](https://github.com/dkomeza/dockolin/blob/main/docs/deploy-config.md#when-a-restore-fails)).
- **A failed first boot** shows just the reason: the agent removes the project and the volume it created, which held nothing else, so the next deployment starts afresh, Edge's setup included.
- **No deploy at all**, while deployments stay `queued`: the agent may have refused `.dockolin/` on `main`, and its log says why, once.

To redeploy Edge, after a fix on `main` or to try the same commit again, re-run the push's run of the `images` workflow: it makes a fresh `edge` deployment of the same images.

## Resetting Edge

Edge keeps its data across deploys, so when it has drifted too far from [Seed data](../development.md#seed-data), **reset** it, without ssh:

```sh
gh workflow run reset-edge.yml
```

The `reset-edge` workflow, dispatched from `main`, copies Edge's newest `edge` deployment, whatever its status: a new `edge` deployment of the same commit and images, with `"reset": true` in its payload, `Edge reset <sha>`. So a Reset runs the commit Edge was last asked to run, its images are always built already, and Edge never goes backwards. It fails, creating nothing, when Edge has no deployment yet, or the newest one's payload isn't a valid `{ "sha", "api", "web" }`.

The agent deploys it like any upgrade (`in_progress`, `resetting to <sha>`): it pulls, stops api and web, and takes the Snapshot, `snapshots/<deployment ID>.db`, which holds what Edge had before the Reset. Then it clears the database (`banki.db` and its WAL files, in the Snapshot's one-off container), and runs Edge's `beforeStart`, `banki migrate`, and its `firstBoot`, `banki setup` with `BANKI_EDGE_EMAIL` and `BANKI_EDGE_PASSWORD` and `banki seed`, on the new images, and starts them. On success the deployment shows `success`, `reset to <sha>`.

- **What's cleared**: the database alone, so every Edge device is signed out. Uploads, the `AUTH_SECRET` and encryption key files, and `snapshots/` stay; the app's own sweep deletes uploads no Card refers to after 24 hours.
- **A newer push** that overtakes a Reset still waiting carries it on: the newest deployment is deployed as a Reset, and the older one is marked `inactive` as usual. A Reset cut short by a restart, once it cleared the database, is finished by whichever deploy comes next, its retry or a newer push's: a mark in the volume (`snapshots/reset`) says so, and every one of them keeps the Snapshot from before the Reset to roll back to.
- **A failed Reset** is rolled back like any failed deploy ([When a Long-lived deploy fails](#when-a-long-lived-deploy-fails)): the Snapshot goes back over `banki.db` and the previous images start, so Edge holds exactly what it held before.
- **With no data volume** yet, a Reset is just a first boot, which sets up and seeds anyway.

## Production's first Setup

Production's first deploy starts it empty, waiting for Setup. Take the Setup token from its logs, and open the link at `https://banki.dkomeza.com` to pick your Email and Password (see [First run](../development.md#first-run)):

```sh
docker logs banki-production-api-1 2>&1 | grep -i setup
```
