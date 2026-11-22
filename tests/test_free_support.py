"""The public free configuration must never send a paid provider request."""
import asyncio
import unittest
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient

from ai_support import AISupport
from portal_institucional import create_app


class QuietAutomation:
    async def periodic_loop(self):
        await asyncio.Event().wait()

    async def close(self):
        pass


class FreeSupportTests(unittest.TestCase):
    def support(self):
        def forbidden_provider(request):
            self.fail("Free support must not call any paid provider")

        return AISupport(api_key="sk-test-012345678901234567890123456789",
                         transport=httpx.MockTransport(forbidden_provider))

    def test_external_ai_is_disabled_by_default_even_with_an_existing_key(self):
        with patch.dict("os.environ", {}, clear=True):
            support = self.support()
        self.assertEqual(support.limiter.daily_limit, 0)
        self.assertEqual(support.config(), {"ai_available": False})
        self.assertEqual(support.status()["configuration_issue"], "ai_disabled")

    def test_explicit_free_setting_blocks_direct_api_requests_without_spending(self):
        with patch.dict("os.environ", {"QG_AI_DAILY_LIMIT": "0"}):
            support = self.support()
        with TestClient(create_app(QuietAutomation, lambda: support)) as client:
            self.assertEqual(client.get("/api/support/config").json(), {"ai_available": False})
            result = client.post("/api/support/respond", json={
                "message": "Como organizar minhas metas para a semana?", "history": []})
            self.assertEqual(result.status_code, 503)
            self.assertEqual(result.json()["mode"], "local")
            self.assertEqual(result.json()["reason"], "not_configured")
            self.assertEqual(support.limiter._count, 0)


if __name__ == "__main__":
    unittest.main()
