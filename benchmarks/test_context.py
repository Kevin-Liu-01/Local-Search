"""Offline checks for the context comparison."""
import unittest
from unittest.mock import patch

import context

PAGE = "https://www.bing.com/search?q=one"
SEARCH = {"search": {"blocked": False, "url": PAGE, "results": [{"rank": 1}]}}


def run(*answers):
    with patch.object(context, "call", side_effect=list(answers)):
        return context.measure("lsearch", {}, len, "bing", "one", 3)


class ContextTests(unittest.TestCase):
    def test_reduction_is_paired_and_ignores_failures(self):
        rows = [{"limit": 3, "ok": True, "search_tokens": 10, "snapshot_tokens": 100},
                {"limit": 3, "ok": True, "search_tokens": 30, "snapshot_tokens": 100},
                {"limit": 3, "ok": False}, {"limit": 10, "ok": True, "search_tokens": 1, "snapshot_tokens": 2}]
        self.assertEqual(context.compare(rows, 3), {
            "attempted": 3, "usable": 2, "median_search_tokens": 20, "median_snapshot_tokens": 100,
            "median_paired_reduction_percent": 80.0})

    def test_snapshot_must_show_the_searched_page(self):
        other = {"snapshot": {"url": "https://example.com/", "elements": []}}
        self.assertEqual(run(({"ok": True}, SEARCH, "{}"), ({"ok": True}, other, "{}"))["error"], "snapshot_of_another_page")
        same = {"snapshot": {"url": PAGE, "elements": [{}]}}
        self.assertTrue(run(({"ok": True}, SEARCH, "{}"), ({"ok": True}, same, "{}"))["ok"])

    def test_blocked_search_is_a_failure(self):
        row = run(({"ok": True}, {"search": {"blocked": True}}, "{}"))
        self.assertEqual(row["error"], "blocked_or_missing_blocked_flag")


if __name__ == "__main__":
    unittest.main()
