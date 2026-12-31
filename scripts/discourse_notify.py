"""Publish an Upptime incident to the Ansible Community forum."""

import json
import os
import sys
from pathlib import Path
from textwrap import shorten
from urllib.parse import urljoin, urlsplit

import httpx2

BOT = "ansible-community-status-page[bot]"


def topic_exists(client: httpx2.Client, issue_id: int) -> bool:
    """Look up a topic by the numeric GitHub issue ID.

    Args:
        client: Authenticated Discourse client.
        issue_id: Globally unique GitHub issue ID.

    Returns:
        Whether Discourse found an existing topic.
    """
    response = client.get(f"/t/external_id/{issue_id}.json")
    if response.status_code == 404:
        return False
    # Discourse redirects a successful lookup to the canonical topic URL.
    if response.status_code in (301, 302, 303, 307, 308):
        target = urlsplit(
            urljoin(str(response.url), response.headers.get("Location", ""))
        )
        origin = urlsplit(str(response.url))
        if (
            (target.scheme, target.netloc) == (origin.scheme, origin.netloc)
            and target.path.startswith("/t/")
            and target.path != origin.path
        ):
            return True
        raise ValueError("Unexpected redirect during topic lookup")
    response.raise_for_status()
    if not isinstance(response.json(), dict) or not response.json().get("id"):
        raise ValueError("Unexpected topic lookup response")
    return True


def notify(
    client: httpx2.Client,
    issue_id: int,
    title: str,
    body: str,
    link: str,
    category: int,
) -> None:
    """Create the incident topic unless it already exists.

    Args:
        client: Authenticated Discourse client.
        issue_id: Globally unique GitHub issue ID.
        title: Incident issue title.
        body: Incident details provided by Upptime.
        link: GitHub issue URL.
        category: Forum category ID for status alerts.
    """
    if topic_exists(client, issue_id):
        return
    summary = shorten(body, width=400, placeholder="…") or title
    response = client.post(
        "/posts.json",
        json={
            "title": title,
            "raw": f"{summary}\n\n[Track the incident on GitHub]({link})",
            "category": category,
            "external_id": str(issue_id),
        },
    )
    # Another creator may have won the race between lookup and creation.
    if response.status_code in (409, 422) and topic_exists(client, issue_id):
        return
    response.raise_for_status()


def main() -> int:
    """Read the GitHub event and notify Discourse for new bot-authored issues.

    Returns:
        Zero for success or an ignored event, one on failure.
    """
    try:
        event = json.loads(
            Path(os.environ["GITHUB_EVENT_PATH"]).read_text(encoding="utf-8")
        )
        if event["action"] != "opened" or event["issue"]["user"]["login"] != BOT:
            return 0
        issue = event["issue"]
        base = os.environ["DISCOURSE_BASE_URL"]
        category = int(os.environ["DISCOURSE_CATEGORY_ID"])
        username = os.environ["DISCOURSE_API_USERNAME"]
        key = os.environ["DISCOURSE_API_KEY"]
        if (
            urlsplit(base).scheme != "https"
            or not urlsplit(base).hostname
            or category <= 0
            or not username
            or not key
        ):
            raise ValueError("Invalid forum configuration")
        with httpx2.Client(
            base_url=base,
            headers={"Api-Key": key, "Api-Username": username},
            follow_redirects=False,
            timeout=15,
        ) as client:
            notify(
                client,
                int(issue["id"]),
                issue["title"],
                issue.get("body") or "",
                issue["html_url"],
                category,
            )
    except httpx2.HTTPStatusError as exc:
        print(
            f"Discourse {exc.request.method} failed (HTTP {exc.response.status_code}).",
            file=sys.stderr,
        )
        return 1
    except httpx2.RequestError:
        print(
            "Unable to reach Discourse. Check the forum URL and network.",
            file=sys.stderr,
        )
        return 1
    except (KeyError, ValueError, TypeError, OSError):
        print(
            "Invalid incident event, Discourse response or forum configuration.",
            file=sys.stderr,
        )
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
