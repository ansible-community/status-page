# Maintainers

## Dependabot

Dependabot checks for GitHub Actions updates weekly. Updates are grouped and
have a seven day cooldown. See [Dependabot configuration](../.github/dependabot.yml).

## GitHub App

This repository uses the **ansible-community-status-page** GitHub App, owned by
the `ansible-community` GitHub organization and installed on that organization.
The Cloudflare Worker also uses this App to trigger the Uptime CI workflow; see
the [Worker README](../worker/README.md).

The App has **read access to Metadata** and **read/write access to Actions, Contents,
Issues, and Workflows**. These permissions allow Upptime to run workflows, commit
status updates, manage incident issues, and access workflow files. See Upptime's
[GitHub App setup documentation](https://upptime.js.org/docs/get-started/) for
the required repository permissions.

## Deploy the Cloudflare Worker

From the repository root, install [Wrangler](https://developers.cloudflare.com/workers/wrangler/), authenticate with Cloudflare, and
deploy the Worker:

```sh
cd worker
npm install
npx wrangler login
npm run deploy
```

Set the GitHub App values as Cloudflare secrets with Wrangler:

```sh
npx wrangler secret put GITHUB_APP_ID
npx wrangler secret put GITHUB_APP_INSTALLATION_ID
```

The Worker expects a PKCS#8 private key. Convert GitHub's downloaded key, then
pipe it to Wrangler:

```sh
umask 077
openssl pkcs8 -topk8 -nocrypt \
  -in /path/to/github-app-key.pem \
  -out /tmp/status-page-worker-key.pem
cat /tmp/status-page-worker-key.pem | npx wrangler secret put GITHUB_APP_PRIVATE_KEY
rm /tmp/status-page-worker-key.pem
```
