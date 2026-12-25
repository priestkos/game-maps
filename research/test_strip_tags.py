#!/usr/bin/env python3
"""Tests for strip_tags() in build_fefw_data (CodeQL py/bad-tag-filter safe)."""
import unittest

from build_fefw_data import strip_tags


class StripTagsTests(unittest.TestCase):
    def test_script_removed_lowercase(self):
        self.assertEqual(strip_tags("before<script>alert(1)</script>after"), "beforeafter")

    def test_script_removed_uppercase(self):
        self.assertEqual(strip_tags("x<SCRIPT type='text/javascript'>bad()</SCRIPT>y"), "xy")

    def test_script_with_attributes_mixed_case(self):
        self.assertEqual(
            strip_tags("ok<ScRiPt src='a.js'>nope</sCrIpT>ok"),
            "okok",
        )

    def test_style_removed(self):
        self.assertEqual(strip_tags("a<style>.x{}</style>b"), "ab")
        self.assertEqual(strip_tags("a<STYLE type='text/css'>.x{}</STYLE>b"), "ab")

    def test_svg_removed(self):
        self.assertEqual(strip_tags("z<svg><path d='M0'/></svg>w"), "zw")
        self.assertEqual(strip_tags("z<SVG viewBox='0 0 1 1'></SVG>w"), "zw")

    def test_br_and_block_end_tags(self):
        self.assertEqual(strip_tags("line1<br>line2"), "line1\nline2")
        self.assertEqual(strip_tags("line1<BR/>line2"), "line1\nline2")
        self.assertEqual(strip_tags("para</p>next"), "para\nnext")
        self.assertEqual(strip_tags("<div>a</DIV><tr>b</Tr>"), "a\nb")

    def test_table_cells(self):
        # Closing </td>/</th> insert tabs, then [ \t]+ normalization turns them into spaces.
        self.assertEqual(strip_tags("<td>left</td><td>right</td>"), "left right")
        self.assertEqual(strip_tags("<TH>h1</TH><TD>v</TD>"), "h1 v")

    def test_generic_tags_stripped(self):
        self.assertEqual(strip_tags("<span class='x'>Hi</span>"), "Hi")
        self.assertEqual(strip_tags("<b>bold</b>"), "bold")

    def test_html_entities(self):
        self.assertEqual(strip_tags("Tom&amp;Jerry"), "Tom&Jerry")
        self.assertEqual(strip_tags("&nbsp;space"), "space")
        self.assertEqual(strip_tags("&#39;quote&#39;"), "'quote'")
        self.assertEqual(strip_tags("&quot;hi&quot;"), '"hi"')
        self.assertEqual(strip_tags("&lt;tag&gt;"), "<tag>")

    def test_whitespace_normalization(self):
        self.assertEqual(strip_tags("  many   spaces  "), "many spaces")
        self.assertEqual(strip_tags("a\n\n\n\nb"), "a\nb")

    def test_script_inside_markup_not_leaked_uppercase(self):
        html = "<p>Keep<SCRIPT>document.cookie</SCRIPT>this</p>"
        self.assertEqual(strip_tags(html), "Keepthis")


if __name__ == "__main__":
    unittest.main()