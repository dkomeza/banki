# The pull agent lives in a repo of its own

The pull agent (ADR-0008) moved out of banki's `deploy/preview/` into **dkomeza/dockolin**, a public repo of its own that deploys any app on the home server, banki among them. banki keeps only its side of the contract: its deploy config and Compose templates under `.dockolin/` on `main`, a workflow that calls dockolin's shared images workflow at a pinned Release, and the workflows that create its other Deployments (`edge`, `production`, Slug Previews, an Edge Reset). The agent reads banki's config from `main` only, never from a pull request's branch, and refuses a template that breaks its hardening rules.

The agent holds the Docker socket as root and updates itself from its repo's `main` (ADR-0009). In a repo of its own, only dkomeza can merge what runs as root on the server, while an app repo, which others may write to, holds no code that runs there. It also leaves one copy of the deploy code for every app, and lets the agent use a GitHub App's short-lived tokens instead of a PAT.

This supersedes where ADR-0008 and ADR-0009 put the agent and how it reaches GitHub; what they decided about pulling prebuilt images, reporting through Deployments and updating through a helper container stands, now for every app. dockolin's docs say how it works now.

## Considered Options

- **Keeping the agent in banki and pointing other apps at it**: rejected. Another app's deploys would depend on banki's `main`, and banki's PR checks and Releases would carry code that isn't banki's.
- **Keeping dockolin private**, with banki's image workflow vendored or kept as banki's own: rejected. It would leave banki with a second copy of the build that drifts.
- **A copy of the agent in each app's repo**: rejected. Each copy drifts, and each repo with Write access for others holds code that runs as root on the server.

## Consequences

- The cut-over (BAN-115) moves banki's running Previews, Edge and Production onto the shared agent without recreating them: its Docker labels and names are the old agent's, and its `banki-newts` project takes over the `banki-previews` and `banki-long-lived` networks.
- A change to how banki is deployed is a change to `.dockolin/` on banki's `main`, or to dockolin and then banki's pin of it.
- dockolin is public, like banki: GitHub lets a private repo's reusable workflow be called only from private repos, and banki calls dockolin's images workflow. What stays secret (the GitHub App's key, the Pangolin key, the Newts' settings, the apps' secrets) lives only on the server, never in either repo.
- banki's docs describe banki's side and link to dockolin's docs for how the agent works.
