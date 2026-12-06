## Site to add

Add an entry like this under `sites` in `.upptimerc.yml`, then replace the example name and URL:

```yaml
- name: Example Service
  url: https://example.org/health
```

## Context

What service does this endpoint monitor? Include the service owner or relevant context if helpful.

## Checklist

- [ ] I added the site entry to `.upptimerc.yml` under `sites`.
- [ ] The URL is public and does not contain credentials or secrets.
- [ ] I used a health-check endpoint if the service provides one.
