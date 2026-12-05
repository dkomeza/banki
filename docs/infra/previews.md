# Previews

A [Preview](../../CONTEXT.md) is either a **PR Preview**, of an open pull request, or a **Slug Preview**, of any branch, asked for by its Slug ([below](#slug-previews)). The two are separate pools, each with its own limits, and neither ever evicts the other's Previews.

Every open pull request from a branch of this repo gets a PR Preview at `https://pr-<N>.banki.dkomeza.com`, drafts included. It is already set up, with the Preview's Email and Password and the [Seed data](../development.md#seed-data). Every push rebuilds it from scratch from the [images CI pushes](images.md#preview-images), with a fresh database, so you sign in again after a push. It's removed when the pull request closes or merges. Fork and Dependabot pull requests get none, the same rule CI uses for the images.

The home server runs other things too, so PR Previews are limited:

- **At most 5 run at once.** When a deploy would make a sixth, the Preview whose last deploy is the oldest is evicted first (a tie goes to the lower pull request number). Only a Preview with a running container counts, or one that is restarting or paused, since it still holds its place: one that failed, one stopped by hand, or what's left after a failed start doesn't. The pull request being deployed is never evicted.
- **Each is removed 7 days after its last deploy**, whatever its state, unless a newer push is still waiting for its images: that one deploys when they arrive.

An evicted or idle Preview comes back on its next push, as the newest. Closing and reopening the pull request doesn't bring it back; pushing does.

Each PR Preview shows on its pull request as a deployment to the `preview` environment:

| Status        | What it means                                                                                                                                                      |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `queued`      | Waiting for the push's images. There's no timeout: a failed image build shows on the pull request, and the next push moves things on                               |
| `in_progress` | Deploying                                                                                                                                                          |
| `success`     | Up, with the Preview's link                                                                                                                                        |
| `failure`     | Didn't start, with a short reason such as `seed exited 1`, `api not healthy after 60 s` or `health reports wrong commit …`. See below                              |
| `inactive`    | The pull request closed (`PR closed`), a newer push replaced it, or it was removed by the limits: `evicted, push to rebuild` or `idle for 7 days, push to rebuild` |

While a new push waits for its images, the Preview of the previous push keeps running.

## Slug Previews

A Slug Preview is a Preview of any branch of this repo, without a pull request: for example one per variant of a prototype ([ADR-0011](../adr/0011-slug-previews-dispatched-from-main-in-a-pool-of-their-own.md)). It lives at `https://<slug>.banki.dkomeza.com`, is set up with the same Email and Password and Seed data as a PR Preview, and runs the same way. Dispatch the `slug-preview` workflow from `main` (the default; `--ref <branch>` would run the branch's own copy of the workflow):

```sh
gh workflow run slug-preview.yml -f branch=proto/blue -f slug=blue
gh workflow run slug-preview.yml -f branch=proto/blue -f slug=blue -f ttl_hours=168
```

The workflow resolves the branch to its head now and builds that commit's images. The Slug Preview doesn't follow later pushes: dispatch it again to redeploy it at the branch's new head, from scratch. It refuses, before it builds or creates anything:

- a Slug that isn't 2 to 40 lowercase letters, digits and single hyphens, starting with a letter and ending with a letter or digit; one starting with `pr-`; and the reserved `www`, `api`, `app`, `admin`, `auth`, `mail`, `status`, `preview`, `previews`, `edge`, `prod`, `production`, `staging`, `banki` and `runner`;
- a branch that doesn't exist, and `dependabot/*` branches;
- a `ttl_hours` that isn't a whole number from 1 to 336;
- a Slug another branch holds: `slug <slug> is held by branch <branch>`. A Slug is held by the branch of its newest deployment until that one is inactive. Take it down first to give it to another branch.

Dispatching needs write access to the repo, and nothing more. Dispatches of one Slug never run at the same time: GitHub keeps one waiting behind the running one, and a newer dispatch replaces the one waiting.

Take a Slug Preview down with `down`, which needs no branch:

```sh
gh workflow run slug-preview.yml -f slug=blue -f down=true
```

That marks the Slug's newest deployment that isn't inactive yet `inactive` (`taken down`), and then sweeps the [images](images.md#preview-images) of every Slug that is down. The agent tears the Preview down on its next loop, and the Slug is free again.

The workflow doesn't wait for the deploy: the pull agent reports on the Slug's deployment in the `slug-preview` environment, with the same statuses as a PR Preview's, `environment_url` set on a success. Read the newest one's state and link with `gh api`:

```sh
id="$(gh api 'repos/dkomeza/banki/deployments?environment=slug-preview&per_page=100' \
  --jq '[.[] | select(.payload.slug == "blue")] | max_by(.created_at) | .id')"
gh api "repos/dkomeza/banki/deployments/$id/statuses" --jq '.[0] | {state, description, environment_url}'
```

| Status        | What it means                                                                                                                                                                                                                                                  |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `queued`      | Claimed, and waiting for its images                                                                                                                                                                                                                            |
| `in_progress` | Deploying                                                                                                                                                                                                                                                      |
| `success`     | Up, with its link                                                                                                                                                                                                                                              |
| `failure`     | Didn't start: `build failed` from the workflow, `images never arrived, dispatch again` when its images still aren't there an hour after the dispatch, a reason from the agent as for a PR Preview, or `invalid slug` for a deployment the workflow didn't make |
| `inactive`    | Removed: `taken down`, `expired after <N> h, dispatch again to rebuild`, `evicted, dispatch again to rebuild`, or `superseded by a newer deploy` when the Slug was dispatched again                                                                            |

Slug Previews are limited apart from PR Previews:

- **Each is removed when its time to live runs out**: `ttl_hours` after it was dispatched, 72 by default and 336 (two weeks) at most. Dispatching it again starts it over.
- **At most 9 run at once**, with the same rules as the PR Previews' cap: a deploy that would make a tenth evicts the Slug Preview whose last deploy is the oldest first (a tie goes to the Slug first in the alphabet).
- **Each runs with less memory and CPU** than a PR Preview: api 128m and half a CPU, web 48m and a quarter, against 256m and 1 CPU, and 128m and half a CPU. The api peaks at about 80 MiB on `banki setup` and on every sign-in, hashing the Password, and is killed for running out of memory at 64m; `web` peaks at about 21 MiB.

An evicted, expired or taken-down Slug Preview doesn't come back by itself: dispatch it again. When a dispatch fails, to build or to deploy, the Slug's earlier Preview goes too, so nothing serves the Slug until it is dispatched again; the Slug stays its branch's until the failed dispatch's time to live runs out or it is taken down.

## How Previews run

The pull agent is [dkomeza/dockolin](https://github.com/dkomeza/dockolin), which deploys every app on the home server, banki among them ([ADR-0038](../adr/0038-the-pull-agent-lives-in-a-repo-of-its-own.md)). It polls GitHub every 30 s and makes the running Previews match the open pull requests and the `slug-preview` deployments ([ADR-0008](../adr/0008-previews-pulled-by-an-agent-on-the-home-server.md), [ADR-0011](../adr/0011-slug-previews-dispatched-from-main-in-a-pool-of-their-own.md)). Nothing from GitHub runs on the server except inside a Preview's containers, and nothing on GitHub can reach the server. How it plans, deploys, evicts and reports is in dockolin's docs: [the deploy config](https://github.com/dkomeza/dockolin/blob/main/docs/deploy-config.md), and its [README](https://github.com/dkomeza/dockolin#readme) for the rest.

banki's side of it:

| Path                                 | What it is                                                                                                                                                                       |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.dockolin/deploy.yaml`              | banki's deploy config: its domain, images, route, health check, the Previews' lifecycle phases, and each pool's cap, idle days, reserved Slugs and limits                        |
| `.dockolin/preview.compose.yaml`     | The Preview template: one Preview as the Compose project `banki-pr-<N>` or `banki-slug-<slug>`, hardened; the agent sets its images, pinned by digest, its labels and its limits |
| `.github/workflows/images.yml`       | Builds a pull request's images ([Container images](images.md))                                                                                                                   |
| `.github/workflows/slug-preview.yml` | Asks for a Slug Preview, takes one down, and sweeps their images                                                                                                                 |

The agent reads `.dockolin/` from `main` only, never from a pull request's branch, so a pull request can't change how its own Preview runs: a change there takes effect once it's merged, on the agent's next loop, and then for each Preview at its next deploy. Running Previews aren't redeployed. A config or template the agent refuses stops every banki deploy until `main` fixes it, and the agent's log says why ([How the agent reads it](https://github.com/dkomeza/dockolin/blob/main/docs/deploy-config.md#how-the-agent-reads-it)).

Each deploy tears down what was there with its volume, pulls the images, and runs the [lifecycle phases](https://github.com/dkomeza/dockolin/blob/main/docs/deploy-config.md#lifecycle-phases) of `deploy.yaml` against the empty volume, each command in a one-off `api` container: `beforeStart`, `banki migrate`, which creates the database, then `firstBoot`, `banki setup` (the Password on stdin only) and `banki seed`. Then it starts the Preview, checks that `/api/health` through Caddy, from inside `web`, reports the pushed commit, and routes `pr-<N>.banki.dkomeza.com` or `<slug>.banki.dkomeza.com` to it through its own Pangolin resource on banki's Previews site.

Each Preview's own network is internal, so it has no internet access. Only its `web` also joins `banki-previews`, an internal network shared with banki's Previews Newt, the one proxy `web` trusts. The agent picks that network's subnet and hands the Newt's address to the template as `DOCKOLIN_PROXY` ([Each app's subnets](https://github.com/dkomeza/dockolin/blob/main/docs/deploy-config.md#each-apps-subnets)). So Previews can reach each other's `web`, but never each other's `api`, never another app's containers, and the agent isn't on that network at all ([how apps are kept apart](https://github.com/dkomeza/dockolin/blob/main/docs/deploy-config.md#each-apps-own-networks-newts-and-secrets)).

## Changing the limits

The pools' limits are in `.dockolin/deploy.yaml`, under `previews.pr` and `previews.slug`: `cap`, `idleDays` (PR Previews), `reserved` (Slugs) and each service's `resources` ([`previews`](https://github.com/dkomeza/dockolin/blob/main/docs/deploy-config.md#previews)). Change them in a pull request like any other change; they apply once it merges. A lower cap evicts nothing by itself: the next deploy evicts as many as it takes to fit within it. New memory and CPU limits apply to each Preview from its next deploy. A reserved Slug goes in `slug-preview.yml`'s list too, which refuses it before anything is built.

At 64m the api is killed for running out of memory on `banki setup` and on every sign-in, and `restart: unless-stopped` hides that from the health check, so lower the api's memory only after trying it.

## Signing in

Every Preview shares one Email and Password, the GitHub Actions secrets `BANKI_PREVIEW_EMAIL` and `BANKI_PREVIEW_PASSWORD` of `dkomeza/banki` (`preview@banki.dkomeza.com`, and a generated Password: 20 lowercase letters and digits in groups of 4, `abcd-efgh-…`, about 100 bits and easy to type on a phone). Keep the Password somewhere safe too: GitHub never shows a secret again. `secrets.yml` encrypts both to the server's key into `.dockolin/secrets.lock.yaml`, in a `chore: update dockolin secrets` pull request, which you merge with the admin bypass ([The secrets workflow](https://github.com/dkomeza/dockolin/blob/main/docs/secrets-workflow.md)). Each Preview runs its pull request's code, which can see the Password, so use it for Previews only and rotate it if it leaks: change the secret, run `gh workflow run secrets.yml`, and merge its pull request. Each Preview takes the new one from its next deploy.

## Setting up the server

The server runs dockolin, not anything from this repo. Setting it up is dockolin's [Adding an app](https://github.com/dkomeza/dockolin/blob/main/docs/adding-an-app.md): banki is an app because the GitHub App is installed on `dkomeza/banki`, and the agent makes banki's Pangolin sites, Newts and networks itself. banki's side needs only `.dockolin/` on `main`, its four `BANKI_*` Actions secrets and their lock ([Signing in](#signing-in)), both GHCR packages public (see [Container images](images.md#public-packages-and-apihealth)) and a DNS record for `*.banki.dkomeza.com` pointing at the Pangolin VPS.

The agent updates itself from dockolin's `main`, never from banki's ([Self-update](https://github.com/dkomeza/dockolin/blob/main/docs/github-app.md#self-update)).

## When a Preview fails

A Preview that fails is left stopped, its link gives a 404, and its deployment shows `failure` with a short reason, such as `seed exited 1`, `api not healthy after 60 s` or `health reports wrong commit …`. The agent doesn't retry a failed deploy: the next push, or closing the pull request, clears it, and for a Slug Preview dispatching it again or its time to live running out. Logs never go to GitHub; read the details on the server:

- The output of `migrate`, `setup` and `seed`, and of every other step, is in the agent's log, each line tagged with its project and step: `docker compose -f agent.compose.yaml logs agent | grep banki-pr-<N>` (or `banki-slug-<slug>`), from dockolin's clone.
- When the Preview didn't start or its health check failed, the Preview's own containers have the story: `docker compose -p banki-pr-<N> logs` (or `-p banki-slug-<slug>`).
- A Slug Preview whose build failed shows `build failed`; the `slug-preview` workflow's run has the build's log.
- When no banki Preview deploys at all, the agent may have refused `.dockolin/` on `main`: its log says why, once.

## Sign-in cookies beside the Previews

Edge and Production share their parent domain with the Previews ([ADR-0017](../adr/0017-edge-follows-main-and-releases-promote-its-images-to-production.md)), and a Preview runs any pull request's code, so it can set cookies for `banki.dkomeza.com` and `dkomeza.com`. A `__Secure-` cookie set for the parent domain would reach Edge and Production too, so the sign-in cookie uses the `__Host-` prefix instead: a browser only accepts it from the exact host, over HTTPS, with `Path=/` and without a `Domain`, so a Preview can't plant or overwrite it. Every `https:` origin gets it, the Previews included.

The cookie was `__Secure-better-auth.session_token` before. The API ignores that name, so every device signs in once more, and the old cookie expires on its own within 30 days.
