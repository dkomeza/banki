# Container images

The images CI builds and pushes to GHCR: what each tag marks, and what sweeps them away. The pull agent on the home server only ever pulls them.

banki's images are built by [dkomeza/dockolin](https://github.com/dkomeza/dockolin)'s shared images workflow ([ADR-0038](../adr/0038-the-pull-agent-lives-in-a-repo-of-its-own.md)), which `.github/workflows/images.yml` calls with banki's two services, `api` and `web`, the same as in `.dockolin/deploy.yaml`. How it builds, caches, cleans up and sweeps is in dockolin's [images workflow](https://github.com/dkomeza/dockolin/blob/main/docs/images-workflow.md); this page is what it does for banki.

| Path                                 | What it is                                                                                                                         |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| `.github/workflows/images.yml`       | Calls dockolin's shared workflow at a pinned Release, and its `edge` job creates Edge's deployment after each `main` build (below) |
| `.github/workflows/slug-preview.yml` | Builds a Slug Preview's images, and sweeps them ([Slug Previews](previews.md#slug-previews))                                       |
| `.github/workflows/release.yml`      | Tags a Release's images `vX.Y.Z` and `latest` ([Releases](releases.md))                                                            |

## Preview images

For Previews, every push to a pull request from a branch of this repo builds both images for `linux/amd64` on GitHub's runners and pushes them to GHCR as `ghcr.io/<owner>/banki-api` and `ghcr.io/<owner>/banki-web`. The home server only pulls them, so no PR code runs there outside a Preview container. Each push adds one version per package, tagged:

| Tag            | What it marks                                                                                                                                                                                           |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pr-<N>`       | The newest push to PR `<N>`; it moves on every push                                                                                                                                                     |
| `pr-<N>-<sha>` | The push of the PR's head commit `<sha>` (the full SHA). The pull agent waits for it and pulls by its digest, and cleanup finds every version PR `<N>` ever pushed by it, since only PR `<N>` pushes it |

When a PR closes, cleanup deletes the versions of every PR that is no longer open, and never a [main build](#main-images), a Release's or a Slug's ([Cleanup](https://github.com/dkomeza/dockolin/blob/main/docs/images-workflow.md#cleanup)). GHCR refuses to delete a package's last tagged version, and a public version downloaded more than 5000 times, so such a version stays. Pull requests from forks and Dependabot get no images.

[Slug Previews](previews.md#slug-previews) push their images to the same two packages from the `slug-preview` workflow, each build tagged only `slug-<slug>-<sha>`, so PR cleanup never touches them. Their own sweep, after every `down` and once a day, deletes every version whose tags are all `slug-…` tags of Slugs that are down (the Slug's newest `slug-preview` deployment is inactive, or it has none), and never a version with any other tag. It keeps a package's last tagged version, as cleanup does.

## Main images

Every push to `main` builds both images for `linux/amd64` and `linux/arm64`, each natively on its own runner, and joins each pair into one multi-arch manifest, tagged `sha-<sha>`: the build of `main`'s commit `<sha>` (the full SHA). Only main builds have `sha-…` tags. No run is ever cancelled, so every commit gets its images, and the workflow doesn't wait for CI on `main`, since every PR passed CI before it merged.

Once both manifests exist, the `edge` job creates an `edge` GitHub deployment of the commit, `queued` (`waiting for the agent`), whose payload holds the commit and the index digests of both images, `{ "sha", "api", "web" }`, from the shared workflow's `digests` output. The pull agent deploys [Edge](../../CONTEXT.md) from those digests, and [a Release](releases.md) promotes the very same ones ([ADR-0017](../adr/0017-edge-follows-main-and-releases-promote-its-images-to-production.md)). Edge never goes backwards: when the newest `edge` deployment is of a descendant of the commit, the build finished out of order and creates none.

To redeploy Edge, re-run a push's run of the `images` workflow: it finds the images already pushed, skips the builds, and creates a fresh deployment with the same digests.

There is no `main` tag any more: nothing read it, and the shared sweep would have kept the version it marked for ever. The one it marked last keeps it until someone deletes that version by hand.

A sweep, once a day and on `gh workflow run images.yml`, keeps the ten newest main builds in each package and deletes the rest along with their platform manifests ([The sweep](https://github.com/dkomeza/dockolin/blob/main/docs/images-workflow.md#the-sweep)). A version with any other tag, a Release's `v…`, `latest`, the `v0.0.1` placeholder, a PR's or a Slug's, is never touched.

## Moving to a newer dockolin

`images.yml` pins the shared workflow at the full SHA of a dockolin Release, with its tag in a comment. To move to a newer Release, read its notes, then change both ([Pinning a Release](https://github.com/dkomeza/dockolin/blob/main/docs/images-workflow.md#pinning-a-release)). The pull request's own Preview is then built by the new Release.

## Public packages and `/api/health`

Both packages start out private. Make each one public once, after its first push (on GitHub: the package's **Package settings**, then **Change visibility**), so the home server can pull them without credentials.

`GET /api/health` reports the build it runs: `version`, the api's `package.json` version, which each [Release](releases.md) bumps; `commit`, the commit its image was built from, the full SHA in a preview or main image and `"dev"` in local dev and in images built locally, such as with `docker compose`; and `release`, `true` only when the api runs with `RELEASE=true`, as Production's does ([Long-lived installations](long-lived.md)). Settings shows them as its last line.
