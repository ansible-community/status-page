# Status Page Workflow Trigger

This Cloudflare Worker dispatches the [`Uptime CI` workflow](../.github/workflows/uptime.yml)
every five minutes. GitHub Actions' scheduler does not work reliably with
recurring five minute jobs, so this Worker triggers the workflow instead.

See the [maintainer documentation](../docs/MAINTAINERS.md) for GitHub App details
and [Cloudflare Worker deployment instructions](../docs/MAINTAINERS.md#deploy-the-cloudflare-worker).
