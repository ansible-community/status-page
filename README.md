<p align="center">
  <a href="https://ansible-community.github.io/status-page/">
    <img alt="Ansible Community logo" src="https://raw.githubusercontent.com/ansible/logos/eabcf6c60b7fac6d3fbe1b3db7307fbd39142e6b/community-logo/Ansible-Community-Logo-RGB-Black.svg" width="420">
  </a>
</p>

<p align="center">Ansible Community Status Page. Powered by <a href="https://upptime.js.org">Upptime</a>.</p>

## Workflows

[![Uptime CI](https://github.com/ansible-community/status-page/workflows/Uptime%20CI/badge.svg)](https://github.com/ansible-community/status-page/actions/workflows/uptime.yml)
[![Response Time CI](https://github.com/ansible-community/status-page/workflows/Response%20Time%20CI/badge.svg)](https://github.com/ansible-community/status-page/actions/workflows/response-time.yml)
[![Graphs CI](https://github.com/ansible-community/status-page/workflows/Graphs%20CI/badge.svg)](https://github.com/ansible-community/status-page/actions/workflows/graphs.yml)
[![Static Site CI](https://github.com/ansible-community/status-page/workflows/Static%20Site%20CI/badge.svg)](https://github.com/ansible-community/status-page/actions/workflows/site.yml)
[![Summary CI](https://github.com/ansible-community/status-page/workflows/Summary%20CI/badge.svg)](https://github.com/ansible-community/status-page/actions/workflows/summary.yml)

## How it works

GitHub Actions checks the configured services every five minutes. Separate workflows record response times, generate graphs, and publish the status page with GitHub Pages. When a service goes down, Upptime opens an issue and closes it after recovery.

## Add a site to monitoring

<!-- Add an entry under `sites` in `.upptimerc.yml` and open a pull request using the Add a site template. -->

To add a service, open a pull request that adds an entry to the `sites` list in [`.upptimerc.yml`](./.upptimerc.yml). Each entry needs a display name and the URL Upptime should check. Use a public health-check endpoint when the service provides one, and do not include credentials or other secrets in the URL.

```yaml
- name: Example Service
  url: https://example.org/health
```

See the [Upptime configuration documentation](https://upptime.js.org/docs/configuration/) for endpoint options. To use this repository's [Add a site PR template](./.github/PULL_REQUEST_TEMPLATE/add-site.md), open your pull request from GitHub's compare page and add `template=add-site.md` to the URL's query string. See GitHub's documentation on [using query parameters to create a pull request](https://docs.github.com/en/pull-requests/reference/using-query-parameters-to-create-a-pull-request).

## Upptime documentation

- [How it works](https://upptime.js.org/docs/)
- [Configuration](https://upptime.js.org/docs/configuration/)
- [Workflow triggers](https://upptime.js.org/docs/triggers/)
- [Notifications](https://upptime.js.org/docs/notifications/)
- [Frequently asked questions](https://upptime.js.org/docs/faq/)

See the [maintainer documentation](./docs/MAINTAINERS.md) for details about
Dependabot, the GitHub App used by this repository, and Cloudflare Worker
deployment instructions.

## License

- This project: [MIT License](./LICENSE) © Ansible Community
- Upptime: [original MIT License](./LICENSE.upptime) © [Anand Chowdhary](https://anandchowdhary.com)
- Data in `history/`: [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/)

## Acknowledgements

- The 90-day availability history display was inspired by [ElfHosted's status page](https://github.com/elfhosted/status.elfhosted.com/tree/master/assets).
