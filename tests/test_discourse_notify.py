import io
import json
import os
import tempfile
import unittest
from contextlib import redirect_stderr
from pathlib import Path
from unittest.mock import patch

import httpx2

from scripts.discourse_notify import BOT, main, notify


class IncidentTests(unittest.TestCase):
    def simulate(self, responses):
        requests = []

        def handle(request):
            requests.append(request)
            return responses[len(requests) - 1]

        with httpx2.Client(
            base_url="https://forum.example", transport=httpx2.MockTransport(handle)
        ) as client:
            notify(
                client,
                12345,
                "Service down",
                "Unreachable from two regions.",
                "https://github.com/example/status/issues/8",
                7,
            )
        return requests

    def test_create(self):
        lookup, create = self.simulate(
            [httpx2.Response(404), httpx2.Response(200, json={"id": 42})]
        )
        self.assertEqual(lookup.url.path, "/t/external_id/12345.json")
        self.assertEqual((create.method, create.url.path), ("POST", "/posts.json"))
        self.assertEqual(
            json.loads(create.content),
            {
                "title": "Service down",
                "category": 7,
                "external_id": "12345",
                "raw": "Unreachable from two regions.\n\n[Track the incident on GitHub](https://github.com/example/status/issues/8)",
            },
        )

    def test_existing(self):
        for response in [
            httpx2.Response(200, json={"id": 42}),
            httpx2.Response(301, headers={"Location": "/t/service-down/42"}),
        ]:
            with self.subTest(status=response.status_code):
                self.assertEqual(len(self.simulate([response])), 1)

    def test_rejected_post_only_succeeds_if_duplicate_exists(self):
        self.simulate(
            [
                httpx2.Response(404),
                httpx2.Response(422),
                httpx2.Response(302, headers={"Location": "/t/service-down/42"}),
            ]
        )
        with self.assertRaises(httpx2.HTTPStatusError):
            self.simulate(
                [httpx2.Response(404), httpx2.Response(422), httpx2.Response(404)]
            )

    def test_unexpected_redirect(self):
        with self.assertRaises(ValueError):
            self.simulate([httpx2.Response(302, headers={"Location": "/login"})])

    def test_other_author_or_event(self):
        for action, author in [("opened", "another-user"), ("closed", BOT)]:
            with tempfile.TemporaryDirectory() as tmp:
                path = Path(tmp) / "event.json"
                path.write_text(
                    json.dumps({"action": action, "issue": {"user": {"login": author}}})
                )
                with patch.dict(
                    os.environ, {"GITHUB_EVENT_PATH": str(path)}, clear=True
                ):
                    self.assertEqual(main(), 0)

    def test_error_contains_status_and_omits_secrets(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "event.json"
            path.write_text(
                json.dumps(
                    {
                        "action": "opened",
                        "issue": {
                            "user": {"login": BOT},
                            "id": 11,
                            "title": "Down",
                            "html_url": "https://github.com/example/status/issues/1",
                        },
                    }
                )
            )
            env = {
                "GITHUB_EVENT_PATH": str(path),
                "DISCOURSE_API_KEY": "private-test-value",
                "DISCOURSE_API_USERNAME": "status",
                "DISCOURSE_CATEGORY_ID": "7",
                "DISCOURSE_BASE_URL": "https://forum.example",
            }
            client = httpx2.Client(
                base_url=env["DISCOURSE_BASE_URL"],
                transport=httpx2.MockTransport(
                    lambda req: httpx2.Response(403, text=env["DISCOURSE_API_KEY"])
                ),
            )
            with (
                patch.dict(os.environ, env),
                patch("scripts.discourse_notify.httpx2.Client", return_value=client),
                redirect_stderr(io.StringIO()) as errors,
            ):
                self.assertEqual(main(), 1)
            self.assertIn("403", errors.getvalue())
            self.assertNotIn(env["DISCOURSE_API_KEY"], errors.getvalue())
