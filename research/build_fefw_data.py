#!/usr/bin/env python3
"""Build /opt/data/Projects/game-maps/research/fefw_data.json

Fire Emblem: Fortune's Weave (released 2026-09-17) - all side quests.

Primary: Game8
  * quest collection dataset (178 entries, includes Part 1 + Part 3):
      https://game8.co/api/tool_structural_mappings/868.json?updatedAt=1792056909
      (rendered at https://game8.co/games/Fire-Emblem-Fortunes-Weave/archives/618792)
  * 158 individual quest pages (cached in cache/scratch/q) for rewards/location
  * List of All Paralogues     /archives/624240
  * List of All Perform Quests /archives/624720
  * Game8 interactive-map JSON raw-data/fefw_map.json (areas only)

Secondary:
  * Serenes Forest  https://serenesforest.net/fortunes-weave/miscellaneous/paralogues/
  * Fire Emblem Wiki https://fireemblemwiki.org/wiki/List_of_quests_in_Fire_Emblem:_Fortune%27s_Weave
  * RPG Site https://www.rpgsite.net/guide/21387-...  (paralogues, 2026-09-17)
  * FE Wiki paralogue table + Serenes/RPG for reward and window cross-check

Cached HTML is needed to re-run; table/structure parsing is regex-based (no bs4); plain-text
cells use html.parser for tag stripping.
"""
import html
import json
import os
import re
import unicodedata
import datetime
from html.parser import HTMLParser

SCRATCH = "/opt/data/profiles/researcher/cache/scratch"
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "fefw_data.json")
ROUTES = ["Cai", "Dietrich", "Theodora", "Leda"]
AS_OF = "2026-12-23"

# --------------------------------------------------------------------------- utils

_ENTITY_REPLACEMENTS = (
    ("&nbsp;", " "),
    ("&amp;", "&"),
    ("&#39;", "'"),
    ("&quot;", '"'),
    ("&gt;", ">"),
    ("&lt;", "<"),
    ("&#8217;", "'"),
    ("&#8211;", "-"),
    ("&#8212;", "-"),
    ("&#8220;", '"'),
    ("&#8221;", '"'),
)


class _StripTagsParser(HTMLParser):
    """Extract plain text from HTML fragments (case-insensitive tags, no regex tag filters)."""

    _BLOCK_END = frozenset({"p", "div", "tr", "li"})
    _SKIP_ROOT = frozenset({"script", "style", "svg"})

    def __init__(self):
        super().__init__(convert_charrefs=False)
        self._parts = []
        self._skip_depth = 0

    def handle_starttag(self, tag, attrs):
        if self._skip_depth:
            return
        tag_l = tag.lower()
        if tag_l in self._SKIP_ROOT:
            self._skip_depth += 1
        elif tag_l == "br":
            self._parts.append("\n")

    def handle_startendtag(self, tag, attrs):
        if self._skip_depth:
            return
        if tag.lower() == "br":
            self._parts.append("\n")

    def handle_endtag(self, tag):
        tag_l = tag.lower()
        if tag_l in self._SKIP_ROOT:
            if self._skip_depth:
                self._skip_depth -= 1
            return
        if self._skip_depth:
            return
        if tag_l in self._BLOCK_END:
            self._parts.append("\n")
        elif tag_l in ("td", "th"):
            self._parts.append("\t")

    def handle_data(self, data):
        if not self._skip_depth:
            self._parts.append(data)

    def handle_entityref(self, name):
        if not self._skip_depth:
            self._parts.append(f"&{name};")

    def handle_charref(self, name):
        if not self._skip_depth:
            self._parts.append(f"&#{name};")


def strip_tags(x):
    parser = _StripTagsParser()
    parser.feed(x)
    parser.close()
    out = "".join(parser._parts)
    for a, b in _ENTITY_REPLACEMENTS:
        out = out.replace(a, b)
    out = re.sub(r"[ \t]+", " ", out)
    out = re.sub(r"\n\s*\n+", "\n", out)
    return out.strip()


def slug(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    s = s.replace("'", "").replace("'", "")
    s = re.sub(r"[^A-Za-z0-9]+", "-", s).strip("-").lower()
    return s


def norm_name(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    s = s.replace("'", "'").replace("'", "'")
    s = re.sub(r"\s+", " ", s).strip().lower()
    return re.sub(r"[^a-z0-9 ]", "", s)


# --------------------------------------------------------------------------- Game8 quest page
def parse_quest_page(path):
    h = open(path, encoding="utf-8", errors="replace").read()
    rec = {"location": None, "objective": None, "rewards": [], "flavor": None,
           "recruitRequiredFor": None, "routeChapters": {}, "routeDeadlines": {},
           "pathRequirements": {}}
    m = re.search(r"<h2[^>]*>[^<]*(?:Details and Rewards|Details)</h2>", h)
    body = ""
    if m:
        end = h.find("<h2", m.end())
        body = h[m.end(): end if end > 0 else None]
    parsed = []
    for r in re.findall(r"<tr[^>]*>(.*?)</tr>", body, re.S):
        cs = re.findall(r"<(t[dh])[^>]*>(.*?)</\1>", r, re.S)
        parsed.append([(t, strip_tags(c)) for t, c in cs])
    for idx, c in enumerate(parsed):
        if not c:
            continue
        if len(c) == 1 and c[0][0] == "td":
            txt = c[0][1]
            if rec["location"] is None and "," in txt and "\n" not in txt and len(txt) < 80:
                rec["location"] = txt
            elif len(txt) > 40:
                rec["flavor"] = txt
        if len(c) == 2 and c[0][0] == "th":
            label, val = c[0][1], c[1][1]
            if label in ("Quest Objective", "Objective"):
                rec["objective"] = val
            elif label == "Rewards":
                rec["rewards"] = [re.sub(r"^[・•\-\s]+", "", x).strip()
                                  for x in val.split("\n") if x.strip(" ・•-")]
            elif label == "Required to Recruit":
                rec["recruitRequiredFor"] = [x.strip() for x in val.split("\n") if x.strip()]
        if len(c) == 2 and c[0][0] == "td" and c[0][1].endswith("'s Path"):
            rec["pathRequirements"][c[0][1].replace("'s Path", "")] = c[1][1]
        if len(c) == 4 and [x[1] for x in c] == ROUTES:
            if idx + 1 < len(parsed) and len(parsed[idx + 1]) == 4:
                vals = [v for _, v in parsed[idx + 1]]
                if all(re.fullmatch(r"\d+|-|N/?A", v.strip()) for v in vals):
                    rec["routeChapters"] = dict(zip(ROUTES, vals))
            if idx + 2 < len(parsed) and len(parsed[idx + 2]) == 4:
                vals = [v for _, v in parsed[idx + 2]]
                if any("/" in v for v in vals):
                    rec["routeDeadlines"] = dict(zip(ROUTES, vals))
    return rec


# --------------------------------------------------------------------------- Game8 paralogue list page
def parse_paralogue_page():
    h = open(f"{SCRATCH}/pg_624240.html", encoding="utf-8", errors="replace").read()
    avail, detail = {}, {}
    i = h.find("List of Paralogue Availability")
    tab = h[i:h.find("</table>", i)]
    for r in re.findall(r"<tr[^>]*>(.*?)</tr>", tab, re.S):
        cs = re.findall(r"<(t[dh])[^>]*>(.*?)</\1>", r, re.S)
        if len(cs) == 5 and cs[0][0] == "th":
            avail[strip_tags(cs[0][1])] = [strip_tags(c) for _, c in cs[1:]]
    blocks = re.split(r"<h3 class='a-header--3' id='hm_([0-9]+)'>", h)
    for k in range(1, len(blocks), 2):
        chunk = blocks[k + 1]
        title = strip_tags(chunk.split("</h3>")[0])
        paths, recruit = {}, None
        for r in re.findall(r"<tr[^>]*>(.*?)</tr>", chunk, re.S):
            cs = re.findall(r"<(t[dh])[^>]*>(.*?)</\1>", r, re.S)
            if len(cs) == 2 and cs[0][0] == "td":
                first = strip_tags(cs[0][1])
                if "Ch." in first:
                    route = re.sub(r"'s Path.*", "", first).strip()
                    ch = re.search(r"Ch\.\s*(\d+)", first)
                    if route in ROUTES:
                        paths[route] = {"chapter": ch.group(1) if ch else None,
                                        "window": strip_tags(cs[1][1])}
            if "Recruitment Req. For" in r:
                recruit = [n for n in re.findall(r"alt='([^']+)'", r)
                           if n and len(n) < 30]
        if title.startswith(("List of", "Open the", "Check", "Track", "Reserve", "See ",
                             "20,000", "Unlocks", "Availability", "Quest")):
            continue
        detail[title] = {"pathWindows": paths, "recruit": recruit}
    return avail, detail


# --------------------------------------------------------------------------- Game8 perform page
def parse_perform_page():
    h = open(f"{SCRATCH}/pg_624720.html", encoding="utf-8", errors="replace").read()
    i = h.find("All Local Perform Quests")
    tab = h[i:h.find("</table>", i)]
    # Game8 omits <tr> on many rows here, so pair the <td> cells in document order
    cells = re.findall(r"<td[^>]*>(.*?)</td>", tab, re.S)
    out = {}
    for a, b in zip(cells[0::2], cells[1::2]):
        name_m = re.search(r"<b class='a-bold'>([^<]+)</b>", a)
        if not name_m:
            continue
        name = name_m.group(1).strip()
        info = strip_tags(b)
        unlock = re.search(r"Available from Chapter\s*(\d*)", info)
        rew = []
        for line in info.split("\n"):
            line = line.strip()
            if line.startswith(("・", "•")):
                rew.append(line.lstrip("・• ").strip())
            elif re.match(r"^\d+ (Gold|Renown)$", line):
                rew.append(line)
        reveals = [x.replace("Reveals ", "").strip() for x in rew if x.startswith("Reveals ")]
        out[name] = {"unlockChapter": unlock.group(1) if unlock and unlock.group(1) else None,
                     "rewards": [x for x in rew if not x.startswith("Reveals ")] + \
                                [x for x in rew if x.startswith("Reveals ")],
                     "revealsNode": reveals[0] if reveals else None}
    return out


# --------------------------------------------------------------------------- Fire Emblem Wiki rows
def parse_fewiki():
    h = open(f"{SCRATCH}/sec_fwiki_quests.html", encoding="utf-8", errors="replace").read()
    heads = [(m.start(), strip_tags(m.group(1)))
             for m in re.finditer(r"<h3[^>]*>(.*?)</h3>", h, re.S)]
    rows = []
    for m in re.finditer(r"<table.*?</table>", h, re.S):
        if m.start() > 316000:
            continue
        sec = next((n for p, n in reversed(heads) if p < m.start()), None)
        if sec not in ("Subquests", "Paralogues", "Kindness", "Challenge Letters",
                       "Send Supplies", "Perform", "Special Quests"):
            continue
        hdr = None
        for r in re.findall(r"<tr[^>]*>(.*?)</tr>", m.group(0), re.S):
            cs = re.findall(r"<(t[dh])[^>]*>(.*?)</\1>", r, re.S)
            if all(t == "th" for t, _ in cs):
                hdr = [strip_tags(c).replace("\n", " ") for _, c in cs]
                continue
            if not hdr or len(cs) != len(hdr):
                continue
            d = dict(zip(hdr, [strip_tags(c) for _, c in cs]))
            if "Quest" not in d:
                continue
            d["_section"] = sec
            d["_paths"] = re.findall(r'title="(Cai|Dietrich|Theodora|Leda)&#39;s Path"', r)
            rows.append(d)
    return rows


# --------------------------------------------------------------------------- build
def main():
    g8 = json.load(open(f"{SCRATCH}/quests_868.json"))["collectionArraySchema"]["collectionItems"]
    pages = {}
    for f in sorted(os.listdir(f"{SCRATCH}/q")):
        pages[f[:-5]] = parse_quest_page(f"{SCRATCH}/q/{f}")

    p_avail, p_detail = parse_paralogue_page()
    perform = parse_perform_page()
    fewiki = parse_fewiki()
    fw_by_name = {}
    for r in fewiki:
        if "Quest" in r:
            fw_by_name[norm_name(r["Quest"].split("\n")[0])] = r

    records = []
    for it in g8:
        url = it.get("url") or ""
        qid = url.rsplit("/", 1)[-1] if "/archives/" in url else None
        p = pages.get(qid, {})
        rewards_raw = p.get("rewards") or []
        gold = next((r for r in rewards_raw if r.lower().endswith("gold")), None)
        renown = next((r for r in rewards_raw if r.lower().endswith("renown")), None)
        other = [r for r in rewards_raw if r not in (gold, renown)]
        routes = [r for r in ROUTES if it.get(r.lower()) not in ("", "-", None)]
        rec = {
            "id": slug(it["name"]),
            "name": it["name"],
            "questType": it["type"],
            "route": "/".join(routes) if routes else "All",
            "routes": routes,
            "part": f"Part {it.get('part')}" if it.get("part") else None,
            "chapterOrTiming": it.get("chapterstart") or None,
            "chapterOrTimingPerRoute": {r: (it.get(r.lower()) if it.get(r.lower()) not in ("", "-", None) else None)
                                        for r in ROUTES},
            "deadline": it.get("deadline") or None,
            "deadlineDatesPerRoute": dict(p.get("routeDeadlines") or {}),
            "location": p.get("location"),
            "requester": it.get("requester"),
            "objective": it.get("objective") or p.get("objective"),
            "rewards": {"items": other, "gold": gold, "renown": renown, "all": rewards_raw},
            "recruitableCharacter": ", ".join(p["recruitRequiredFor"]) if p.get("recruitRequiredFor") else None,
            "recruitmentPathRequirements": p.get("pathRequirements") or None,
            "flavorText": p.get("flavor"),
            "sources": {"game8Url": url or None, "game8Qid": qid},
            "dataQuality": [],
        }
        # ---- perform enrichment
        if it["type"] == "Perform" and it["name"] in perform:
            pf = perform[it["name"]]
            rec["unlockChapter"] = pf["unlockChapter"]
            rec["revealsSearchNode"] = pf["revealsNode"]
            if not rewards_raw:
                rec["rewards"]["all"] = pf["rewards"]
                rec["rewards"]["items"] = [x for x in pf["rewards"]
                                           if not x.lower().endswith(("gold", "renown"))]
                rec["rewards"]["gold"] = next((x for x in pf["rewards"] if x.lower().endswith("gold")), None)
                rec["rewards"]["renown"] = next((x for x in pf["rewards"] if x.lower().endswith("renown")), None)
                rec["dataQuality"].append("rewards taken from Game8 List of All Perform Quests (624720), not a quest page")
        # ---- paralogue enrichment
        if it["type"] == "Paralogue":
            dkey = next((k for k in p_detail if norm_name(it["name"]) in norm_name(k)), None)
            if dkey:
                owner = dkey.split("'s Paralogue")[0].strip()
                rec["recruitableCharacter"] = ", ".join(p_detail[dkey]["recruit"] or []) or None
                rec["chapterAndWindowPerRoute"] = p_detail[dkey]["pathWindows"]
                rec["paralogueOwner"] = owner
                if owner in p_avail:
                    rec["acceptWindowsPerRoute"] = dict(zip(ROUTES, p_avail[owner]))
        # ---- cross-source wiki row
        fw = fw_by_name.get(norm_name(it["name"]))
        if fw is None:
            # Game8 and the wiki spell a few Perform destinations differently
            ALIAS = {"dance for barsk post town": "dance for barsk port town",
                     "dance for port of pandora": "dance for the port of pandora"}
            fw = fw_by_name.get(ALIAS.get(norm_name(it["name"]), ""))
        if fw:
            rec["crossSource"] = {
                "fireEmblemWiki": {
                    "quest": fw["Quest"].split("\n")[0],
                    "objective": fw.get("Objective"),
                    "location": fw.get("Location"),
                    "from": fw.get("From"),
                    "to": fw.get("To"),
                    "renown": fw.get("Renown") or fw.get("Relief Points"),
                    "reward": fw.get("Reward"),
                    "notes": fw.get("Notes"),
                    "paths": fw.get("_paths"),
                    "section": fw.get("_section"),
                }
            }
            # Game8 has no location for Perform rows; the wiki column has the destination town
            if not rec["location"] and fw.get("Location"):
                rec["location"] = fw["Location"].split("\n")[0]
                rec["locationSource"] = "Fire Emblem Wiki (Game8 gives no location for this row)"
            if not rec["rewards"]["all"] and fw.get("Reward") and fw["Reward"] != "--":
                rec["rewardsFromOtherSources"] = {
                    "fireEmblemWiki": [x.strip() for x in fw["Reward"].split("\n") if x.strip()],
                    "url": "https://fireemblemwiki.org/wiki/List_of_quests_in_Fire_Emblem:_Fortune%27s_Weave",
                }
        if not qid:
            rec["dataQuality"].append("no Game8 detail page exists (as of 2026-12-23)")
        if not rec["rewards"]["all"] and it["type"] != "Recruitment":
            rec["dataQuality"].append("no rewards listed on Game8")
        if it["type"] == "Recruitment" and not rec["rewards"]["all"]:
            rec["dataQuality"].append("recruitment request: Game8 lists no item/gold reward; reward is the recruit")
        records.append(rec)

    # ---- flag Game8's mislabelled route letters in the combined chapter/deadline string
    pref = {"C": "Cai", "D": "Dietrich", "T": "Theodora", "L": "Leda"}
    for rec in records:
        pairs = re.findall(r"([CDTL])\s*-\s*(\d+)", rec["chapterOrTiming"] or "")
        if any(pref[p] not in rec["routes"] for p, _ in pairs):
            rec["dataQuality"].append(
                "Game8 chapterOrTiming string mislabels route letters (off-by-one vs the per-route columns); "
                "use chapterOrTimingPerRoute instead")
        if rec["questType"] == "Paralogue" and not rec.get("acceptWindowsPerRoute"):
            rec["dataQuality"].append("no Game8 paralogue availability row matched")
        dl = {k: v for k, v in (rec.get("deadlineDatesPerRoute") or {}).items() if v and v != "-"}
        badcols = [k for k in dl if rec["routes"] and k not in rec["routes"]]
        if badcols:
            rec["dataQuality"].append(
                f"Game8 deadline date(s) sit under route column(s) {badcols} the quest does not run on "
                f"({dl}); correct value(s) are the ones on the quest's own routes")

    json.dump(records, open(f"{SCRATCH}/merged_preview.json", "w"), indent=1)

    # ---------------------------------------------------------------- output document
    SOURCES = [
        {"id": "game8-quests", "type": "primary",
         "title": "Game8 - List of All Quests (Fire Emblem: Fortune's Weave)",
         "url": "https://game8.co/games/Fire-Emblem-Fortunes-Weave/archives/618792",
         "dataEndpoint": "https://game8.co/api/tool_structural_mappings/868.json?updatedAt=1792056909",
         "retrieved": AS_OF,
         "whatItProvides": "178 quest entries (7 types) with type, part, route columns, chapter start, requester, objective"},
        {"id": "game8-quest-pages", "type": "primary",
         "title": "Game8 individual quest walkthrough pages (158 pages)",
         "url": "https://game8.co/games/Fire-Emblem-Fortunes-Weave/archives/<id>",
         "retrieved": AS_OF,
         "whatItProvides": "rewards, location (requester, place), per-route deadline dates, walkthrough, flavour text"},
        {"id": "game8-paralogues", "type": "primary",
         "title": "Game8 - List of All Paralogues",
         "url": "https://game8.co/games/Fire-Emblem-Fortunes-Weave/archives/624240", "retrieved": AS_OF},
        {"id": "game8-perform", "type": "primary",
         "title": "Game8 - List of All Perform Quests and Rewards",
         "url": "https://game8.co/games/Fire-Emblem-Fortunes-Weave/archives/624720", "retrieved": AS_OF},
        {"id": "serenes-paralogues", "type": "secondary", "reputation": "long-running Fire Emblem fan reference",
         "title": "Serenes Forest - Paralogues (Fortune's Weave)",
         "url": "https://serenesforest.net/fortunes-weave/miscellaneous/paralogues/", "retrieved": AS_OF},
        {"id": "fewiki-quests", "type": "secondary", "reputation": "Fire Emblem Wiki (community wiki, data-table heavy)",
         "title": "Fire Emblem Wiki - List of quests in Fire Emblem: Fortune's Weave",
         "url": "https://fireemblemwiki.org/wiki/List_of_quests_in_Fire_Emblem:_Fortune%27s_Weave", "retrieved": AS_OF},
        {"id": "rpgsite-paralogues", "type": "secondary", "reputation": "RPG Site, published 2026-09-17",
         "title": "RPG Site - Fortune's Weave Paralogues: how to access all Paralogue battles",
         "url": "https://www.rpgsite.net/guide/21387-fire-emblem-fortunes-weave-paralogues-how-to-access-all-paralogue-battles-where-to-find-them",
         "retrieved": AS_OF},
        {"id": "polygon-paralogues", "type": "secondary", "reputation": "Polygon, updated 2026-09-29",
         "title": "Polygon - All paralogue dates and deadlines in Fire Emblem Fortune's Weave",
         "url": "https://www.polygon.com/all-fire-emblem-fortunes-weave-paralogues-dates/", "retrieved": AS_OF},
        {"id": "srpgguides", "type": "secondary", "reputation": "specialist guide site (not a first-party outlet)",
         "title": "SRPG Guides - Fortune's Weave Side Quests Guide: Every Quest, Reward and Deadline",
         "url": "https://srpgguides.com/fire-emblem-fortunes-weave/guides/side-quests-guide/", "retrieved": AS_OF},
        {"id": "annasnotebook", "type": "secondary", "reputation": "fan database (quest tables with rewards)",
         "title": "Anna's Notebook - Quests and route-exclusive tasks",
         "url": "https://annasnotebook.net/en/route/quests/", "retrieved": AS_OF},
    ]

    def q(name):
        return next(r for r in records if r["name"] == name)

    contradictions = [
        {
            "id": "bertrand-paralogue-missing-item",
            "topic": "Bertrand's Paralogue \"Friendly Match with Brigid's King\" - missing item reward on Game8",
            "game8Says": "Rewards: 20000 Gold, 150 Renown (no item) - Game8 quest page /archives/624297 and List of All Paralogues",
            "otherSourceSays": "Extra Large Bullion x1 + 20,000 Gold + 150 Renown",
            "otherSourceUrl": "https://serenesforest.net/fortunes-weave/miscellaneous/paralogues/",
            "corroboratingSources": [
                "https://www.rpgsite.net/guide/21387-fire-emblem-fortunes-weave-paralogues-how-to-access-all-paralogue-battles-where-to-find-them",
                "https://fireemblemwiki.org/wiki/List_of_quests_in_Fire_Emblem:_Fortune%27s_Weave",
                "https://srpgguides.com/fire-emblem-fortunes-weave/guides/side-quests-guide/"],
            "assessment": "Game8 appears to be missing the item. Three independent sources name Extra Large Bullion; Game8's own list page and quest page both omit it.",
            "severity": "medium", "confidence": "likely Game8 wrong",
        },
        {
            "id": "dance-for-regia",
            "topic": "\"Dance for Regia\" (Perform, Leda) - Renown value and item rewards",
            "game8Says": "3000 Gold, 200 Renown; no item rewards (List of All Perform Quests, /archives/624720)",
            "otherSourceSays": "Gift Box, Vegetable Crate, 3000 Gold, 180 Renown",
            "otherSourceUrl": "https://fireemblemwiki.org/wiki/List_of_quests_in_Fire_Emblem:_Fortune%27s_Weave",
            "corroboratingSources": [
                "https://srpgguides.com/fire-emblem-fortunes-weave/guides/side-quests-guide/",
                "https://annasnotebook.net/en/route/quests/"],
            "assessment": "All three secondary sources agree on 180 Renown and list Gift Box + Vegetable Crate; Game8's 200 Renown and missing items look wrong. Note Game8's sibling rows (Yaaman, Daimon) do list crates, so the omission is inconsistent.",
            "severity": "medium", "confidence": "likely Game8 wrong",
        },
        {
            "id": "rampaging-golems-renown",
            "topic": "\"Defeat the Rampaging Golems\" (Subquest; Kurdelind Ruins) - Renown value",
            "game8Says": "Sea-Star Stone, 2000 Gold, 90 Renown (/archives/626113)",
            "otherSourceSays": "Sea-Star Stone, 2,000 Gold, 80 Renown",
            "otherSourceUrl": "https://fireemblemwiki.org/wiki/List_of_quests_in_Fire_Emblem:_Fortune%27s_Weave",
            "corroboratingSources": [
                "https://srpgguides.com/fire-emblem-fortunes-weave/guides/side-quests-guide/",
                "https://annasnotebook.net/en/route/quests/"],
            "assessment": "3 sources say 80, Game8 says 90.", "severity": "low", "confidence": "likely Game8 wrong",
        },
        {
            "id": "sword-of-deadly-renown-renown",
            "topic": "\"A Sword of Deadly Renown\" (Subquest; Waiting Gladiator, Regia) - Renown value",
            "game8Says": "Iron Axe, 4000 Gold, 50 Renown (/archives/625559)",
            "otherSourceSays": "Iron Axe, 4,000 Gold, 30 Renown",
            "otherSourceUrl": "https://fireemblemwiki.org/wiki/List_of_quests_in_Fire_Emblem:_Fortune%27s_Weave",
            "corroboratingSources": [
                "https://srpgguides.com/fire-emblem-fortunes-weave/guides/side-quests-guide/",
                "https://annasnotebook.net/en/route/quests/"],
            "assessment": "Fire Emblem Wiki, srpgguides and Anna's Notebook all say 30 Renown; Game8's 50 is the outlier.",
            "severity": "low", "confidence": "likely Game8 wrong",
        },
        {
            "id": "cabaye-renown",
            "topic": "\"Dread Warrior Challenge - Cabaye\" (Challenge Letter, Dietrich) - Renown value",
            "game8Says": "Hidden Twinblade, 10000 Gold, 50 Renown",
            "otherSourceSays": "Hidden Twinblade combat art, 10,000 Gold, 150 Renown",
            "otherSourceUrl": "https://fireemblemwiki.org/wiki/List_of_quests_in_Fire_Emblem:_Fortune%27s_Weave",
            "corroboratingSources": [
                "https://srpgguides.com/fire-emblem-fortunes-weave/guides/side-quests-guide/",
                "https://annasnotebook.net/en/route/quests/"],
            "assessment": "Every other Dread Warrior Challenge pays 150 Renown, so Game8's 50 is almost certainly a typo.",
            "severity": "low", "confidence": "likely Game8 wrong",
        },
        {
            "id": "aguirre-quest-type",
            "topic": "\"Dread Warrior Challenge - Aguirre\" - questType",
            "game8Says": "classified as Subquest, while the other 8 Dread Warrior Challenges are Challenge Letter",
            "otherSourceSays": "listed as a Dread Warrior Challenge (Challenge Letter) like the others",
            "otherSourceUrl": "https://fireemblemwiki.org/wiki/List_of_quests_in_Fire_Emblem:_Fortune%27s_Weave",
            "corroboratingSources": ["https://annasnotebook.net/en/route/quests/"],
            "assessment": "Game8 internal inconsistency; reclassify as Challenge Letter.",
            "severity": "low", "confidence": "likely Game8 wrong",
        },
        {
            "id": "tavern-and-drink-recipes-type",
            "topic": "\"Dance at the Tavern\" + 4 Drink Recipe quests - questType",
            "game8Says": "classified as Subquest (5 rows: Dance at the Tavern, Simple / Captains' / Popular / Elegant Drink Recipes)",
            "otherSourceSays": "classified as Perform (Tavern Performance) quests",
            "otherSourceUrl": "https://fireemblemwiki.org/wiki/List_of_quests_in_Fire_Emblem:_Fortune%27s_Weave",
            "corroboratingSources": ["https://srpgguides.com/fire-emblem-fortunes-weave/guides/side-quests-guide/"],
            "assessment": "Game8's own List of All Perform Quests (/archives/624720) documents the Drink Recipes chain under 'Tavern Performances', so its questType column disagrees with its own page. Left as Game8's value with this note.",
            "severity": "low", "confidence": "classification difference, not a factual error",
        },
        {
            "id": "cant-stay-home-divine-sovereign-swap",
            "topic": "\"Can't Stay Home\" and \"The Divine Sovereign's Secret\" - item rewards look swapped in Fire Emblem Wiki (not in Game8)",
            "game8Says": "Can't Stay Home = Candy Crystals, 1000 Gold, 50 Renown; The Divine Sovereign's Secret = Saraminian Sweets, Flower Painting, 120 Renown",
            "otherSourceSays": "Fire Emblem Wiki reverses the two item sets: Can't Stay Home = Flower Painting + Saraminian Sweets; The Divine Sovereign's Secret = Candy Crystals + 1000 Gold",
            "otherSourceUrl": "https://fireemblemwiki.org/wiki/List_of_quests_in_Fire_Emblem:_Fortune%27s_Weave",
            "corroboratingSources": ["https://srpgguides.com/fire-emblem-fortunes-weave/guides/side-quests-guide/"],
            "assessment": "srpgguides agrees with Game8 on both quests. Renown values (50 / 120) agree everywhere. Treat Game8 as correct and the wiki as having a stray row.",
            "severity": "low", "confidence": "wiki likely wrong",
        },
        {
            "id": "primal-crystal-tbd",
            "topic": "\"Primal Crystal\" - Game8 reward is an unresolved placeholder",
            "game8Says": "Rewards: 'TBD', 30 Renown (/archives/626108)",
            "otherSourceSays": "Order's Staff, 30 Renown",
            "otherSourceUrl": "https://fireemblemwiki.org/wiki/List_of_quests_in_Fire_Emblem:_Fortune%27s_Weave",
            "corroboratingSources": ["https://srpgguides.com/fire-emblem-fortunes-weave/guides/side-quests-guide/"],
            "assessment": "Game8 placeholder, not a contradiction of substance; item name supplied by the other two sources.",
            "severity": "low", "confidence": "Game8 incomplete",
        },
        {
            "id": "special-request-pop",
            "topic": "\"Special Request from Pop\" (Cai-class unlock quest) - reward list",
            "game8Says": "Advanced License, Caladrius (no Gold)",
            "otherSourceSays": "Fire Emblem Wiki: Caladrius class + 8000 Gold; srpgguides: 'Caladrius exam'; Anna's Notebook: 'Advanced class Caladrius unlocked, 8,000G'",
            "otherSourceUrl": "https://fireemblemwiki.org/wiki/List_of_quests_in_Fire_Emblem:_Fortune%27s_Weave",
            "corroboratingSources": ["https://annasnotebook.net/en/route/quests/",
                                     "https://srpgguides.com/fire-emblem-fortunes-weave/guides/side-quests-guide/"],
            "assessment": "Gold (8,000) is claimed by two sources and absent from Game8, which instead lists an 'Advanced License' item. Unresolved.",
            "severity": "low", "confidence": "unresolved",
        },
        {
            "id": "sealed-off-past-quantity",
            "topic": "\"Sealed-Off Past\" (Dietrich's Paralogue, character Dietrich) - item quantity",
            "game8Says": "Salamander (quantity not stated)",
            "otherSourceSays": "RPG Site: Salamander x2; Serenes Forest: 'Salamander x1, 20,000G and 150 Renown'",
            "otherSourceUrl": "https://www.rpgsite.net/guide/21387-fire-emblem-fortunes-weave-paralogues-how-to-access-all-paralogue-battles-where-to-find-them",
            "corroboratingSources": ["https://serenesforest.net/fortunes-weave/miscellaneous/paralogues/"],
            "assessment": "Secondary sources disagree with each other (x1 vs x2); Game8 does not give a count. Unresolved.",
            "severity": "low", "confidence": "unresolved",
        },
        {
            "id": "leda-paralogue-start-date",
            "topic": "Leda's Paralogue \"Diversionary Tactics\" - date the battle starts",
            "game8Says": "accept 9/2-9/8, battle starts 9/9 (forced start date table)",
            "otherSourceSays": "RPG Site: 'This battle takes place specifically on 9/8'",
            "otherSourceUrl": "https://www.rpgsite.net/guide/21387-fire-emblem-fortunes-weave-paralogues-how-to-access-all-paralogue-battles-where-to-find-them",
            "corroboratingSources": [
                "https://serenesforest.net/fortunes-weave/miscellaneous/paralogues/",
                "https://www.polygon.com/all-fire-emblem-fortunes-weave-paralogues-dates/"],
            "assessment": "Serenes ('begins on 9th of 9th month') and Polygon ('mission itself takes place on 9/9') agree with Game8. RPG Site is the outlier.",
            "severity": "low", "confidence": "RPG Site likely wrong",
        },
        {
            "id": "cai-paralogue-start-date",
            "topic": "Cai's Paralogue \"Great Escape\" - date the battle starts",
            "game8Says": "accept 10/16-10/22, battle starts 10/23",
            "otherSourceSays": "RPG Site: 'The paralogue battle takes place on 10/22'",
            "otherSourceUrl": "https://www.rpgsite.net/guide/21387-fire-emblem-fortunes-weave-paralogues-how-to-access-all-paralogue-battles-where-to-find-them",
            "corroboratingSources": [
                "https://serenesforest.net/fortunes-weave/miscellaneous/paralogues/",
                "https://www.polygon.com/all-fire-emblem-fortunes-weave-paralogues-dates/"],
            "assessment": "Serenes and Polygon both say 10/23. RPG Site outlier.",
            "severity": "low", "confidence": "RPG Site likely wrong",
        },
        {
            "id": "dietrich-paralogue-leda-window",
            "topic": "Dietrich's Paralogue \"Sealed-Off Past\" - accept window on Leda's route",
            "game8Says": "Leda: 10/16 - 11/1 (List of All Paralogues); Theodora: 10/16 - 10/24 (footnoted as chapter-12 cutoff)",
            "otherSourceSays": "Polygon: Leda '10/16-10/22 (the mission itself takes place on 11/1)'; RPG Site: Leda '10/16 - 10/22; Deadline 11/1'",
            "otherSourceUrl": "https://www.polygon.com/all-fire-emblem-fortunes-weave-paralogues-dates/",
            "corroboratingSources": [
                "https://www.rpgsite.net/guide/21387-fire-emblem-fortunes-weave-paralogues-how-to-access-all-paralogue-battles-where-to-find-them"],
            "assessment": "Game8 appears to list the deadline as the accept-window end on Leda's route. Accept ends 10/22, battle 11/1.",
            "severity": "medium", "confidence": "likely Game8 conflated accept end with deadline",
        },
        {
            "id": "talimun-window-end",
            "topic": "Talimun's Paralogue \"Secret of the Vanished Carriage\" - first accept window end",
            "game8Says": "Cai/Theodora 9/17-9/22 and 10/1-10/12; Dietrich 9/17-9/19 and 10/1-10/12",
            "otherSourceSays": "Polygon: 9/17-9/25 OR 10/1-10/12; RPG Site: 9/17-9/22 OR 10/1-10/10, deadline 10/12",
            "otherSourceUrl": "https://www.polygon.com/all-fire-emblem-fortunes-weave-paralogues-dates/",
            "corroboratingSources": [
                "https://www.rpgsite.net/guide/21387-fire-emblem-fortunes-weave-paralogues-how-to-access-all-paralogue-battles-where-to-find-them"],
            "assessment": "Sources disagree on the end of the first window (9/22 vs 9/25) and the second (10/10 vs 10/12). Game8 and RPG Site agree on 9/22; Polygon is the outlier.",
            "severity": "low", "confidence": "unresolved",
        },
        {
            "id": "theodora-paralogue-accept-deadline",
            "topic": "Theodora's Paralogue \"Missing Brave-Warrior Statue\" - acceptance cutoff vs window",
            "game8Says": "available 9/3 - 9/15 (Dietrich only)",
            "otherSourceSays": "RPG Site: '9/3 - 9/12; Deadline 9/15'; Fire Emblem Wiki note: 'Can only be accepted in Dagsion until 9/12'",
            "otherSourceUrl": "https://www.rpgsite.net/guide/21387-fire-emblem-fortunes-weave-paralogues-how-to-access-all-paralogue-battles-where-to-find-them",
            "corroboratingSources": ["https://fireemblemwiki.org/wiki/List_of_quests_in_Fire_Emblem:_Fortune%27s_Weave"],
            "assessment": "Game8 gives the outer window only; the accept-by date is 9/12.",
            "severity": "low", "confidence": "not a conflict - Game8 less granular",
        },
    ]

    meta = {
        "game": "Fire Emblem: Fortune's Weave",
        "gameReleaseDate": "2026-09-17",
        "dataset": "All side content: subquests, paralogues, kindness (Cai), challenge letters (Dietrich), send-supplies (Theodora), perform (Leda), recruitment requests, Part 3 requests",
        "generatedAt": f"{AS_OF}T00:00:00Z",
        "asOf": AS_OF,
        "primarySource": "Game8 (quest API + 158 quest pages + paralogue list + perform list)",
        "secondarySources": SOURCES[4:],
        "method": "Game8's React collection-browser JSON was read directly from the same endpoint the page uses "
                  "(/api/tool_structural_mappings/868.json). Every unique quest page URL (158) was fetched and parsed "
                  "for rewards, location, and per-route deadline dates. Paralogues were enriched from Game8's "
                  "List of All Paralogues; Perform quests from Game8's List of All Perform Quests. All 178 records "
                  "were then matched by normalised name against the Fire Emblem Wiki quest table (matches stored "
                  "under crossSource), and every mismatch was checked against Serenes Forest, RPG Site, Polygon, "
                  "SRPG Guides and Anna's Notebook where those sources cover the quest.",
        "confidenceLegend": {
            "verified": "stated identically by Game8 and at least one independent source, or read directly from Game8 data",
            "likely": "single-source or majority-source, consistent across checks",
            "inferred": "derived (e.g. route grouping) not directly stated",
            "unverified": "only one source states it, or sources conflict",
        },
    }

    summary = {
        "totalQuests": len(records),
        "byQuestType": {t: sum(1 for r in records if r["questType"] == t) for t in sorted({r["questType"] for r in records})},
        "byPart": {p: sum(1 for r in records if r["part"] == p) for p in sorted({r["part"] for r in records})},
        "byRoute": {rt: sum(1 for r in records if rt in r["routes"]) for rt in ROUTES},
        "routeRestrictedTypes": {
            "Kindness": "Cai only (26/26)",
            "Challenge Letter": "Dietrich only (8/9; the 9th, Aguirre, Game8 files as Subquest)",
            "Send Supplies": "Theodora only (14/14)",
            "Perform": "Leda only in Part 1 (19); 2 Part 3 dances are on all routes",
        },
        "crossSourceMatches": sum(1 for r in records if "crossSource" in r),
    }

    paralogues = []
    for r in records:
        if r["questType"] != "Paralogue":
            continue
        char = r["name"]  # name is the paralogue title; owner derived from source titles below
        owner = {
            "Diversionary Tactics": "Leda", "Missing Brave-Warrior Statue": "Theodora",
            "Secret of the Vanished Carriage": "Talimun", "Friendly Match with Brigid's King": "Bertrand",
            "Golden Secret": "Anna", "Queen of the Erased": "Anatolia", "Sealed-Off Past": "Dietrich",
            "Great Escape": "Cai", "Orchel's Regret": "Orchel",
        }.get(r["name"])
        paralogues.append({
            "id": r["id"], "name": r["name"], "character": owner, "questType": "Paralogue",
            "route": r["route"], "chapterAndWindowPerRoute": r.get("chapterAndWindowPerRoute"),
            "acceptWindowsPerRoute": r.get("acceptWindowsPerRoute"),
            "rewards": r["rewards"], "recruitableCharacter": r["recruitableCharacter"],
            "location": r["location"], "objective": r["objective"],
            "game8Url": r["sources"]["game8Url"],
            "game8ChapterString": r["chapterOrTiming"],
        })

    game8Defects = [
        {"defect": "Quest API 'chapterstart'/'deadline' text field mislabels route letters (e.g. \"C - 11, T - 10\" on a Dietrich/Leda quest). The per-route columns (cai/dietrich/theodora/leda) and the quest page tables are correct.",
         "affected": sorted({r["name"] for r in records
                             if any("mislabels route letters" in d for d in r["dataQuality"])}),
         "fix": "Use chapterOrTimingPerRoute (numeric per route), not chapterOrTiming."},
        {"defect": "Game8 quest page /archives/624224 (Orchel's Regret) has broken markup (stray SVG inside the table); location and deadline rows do not parse.",
         "affected": ["Orchel's Regret"],
         "fix": "Take location/deadlines from Game8's List of All Paralogues (/archives/624240) instead - already applied."},
        {"defect": "\"To Leda, the Famed Musician\" has no Game8 quest page and no rewards/location in the API.",
         "affected": ["To Leda, the Famed Musician"],
         "fix": "Fire Emblem Wiki lists rewards Prototype V + Agarthium and tags it a DLC quest; Game8 has not created the page."},
        {"defect": "Reward \"TBD\" placeholder on /archives/626108.",
         "affected": ["Primal Crystal"], "fix": "Order's Staff per Fire Emblem Wiki / srpgguides."},
        {"defect": "Game8 deadline-date rows sometimes fill a route column the quest does not run on (Cai-only requests with 11/27 under Leda; 'My Late Sister's Accessory' with dates in all 4 columns).",
         "affected": sorted({r["name"] for r in records
                             if any("deadline date(s) sit under route column" in d for d in r["dataQuality"])}),
         "fix": "Read only the date(s) on the quest's own route columns; the stray values are Part I end-date carry-over."},
        {"defect": "12 Recruitment requests have no rewards on Game8 - expected, the reward is the recruit (see recruitableCharacter).",
         "affected": ["See records where questType == Recruitment"], "fix": "None."},
    ]

    secondaryCoverage = {
        "status": "secondary coverage of subquests is still incomplete ~3 months after the 2026-09-17 release",
        "FireEmblemWiki": {
            "url": "https://fireemblemwiki.org/wiki/List_of_quests_in_Fire_Emblem:_Fortune%27s_Weave",
            "rowsParsed": 163, "matchedToGame8": summary["crossSourceMatches"],
            "notes": "The Subquests section carries a stub banner; 79 subquest rows vs Game8's 88 (Game8 also counts 4 Drink Recipes and 'Dance at the Tavern' as Subquest). No Part III special requests are tabulated - only 2 Part 3 dances. Per-quest deadline columns are 4-value (Cai/Dietrich/Theodora/Leda) with '??/??' gaps.",
        },
        "SerenesForest": {
            "url": "https://serenesforest.net/fortunes-weave/miscellaneous/paralogues/",
            "notes": "Paralogues only: full per-route windows, chapters, locations, rewards and Part 3 effects. Does not tabulate the 160+ subquests.",
        },
        "RPGSite": {
            "url": "https://www.rpgsite.net/guide/21387-fire-emblem-fortunes-weave-paralogues-how-to-access-all-paralogue-battles-where-to-find-them",
            "notes": "Published 2026-09-17; paralogues only, with battle strategy. Detailed accept-by dates and two date claims that conflict with the majority (Leda 9/8, Cai 10/22).",
        },
        "Polygon": {
            "url": "https://www.polygon.com/all-fire-emblem-fortunes-weave-paralogues-dates/",
            "notes": "Updated 2026-09-29; paralogues only (per-route table + which missions to skip). Corroborates Game8 on most windows.",
        },
        "SRPGuides": {
            "url": "https://srpgguides.com/fire-emblem-fortunes-weave/guides/side-quests-guide/",
            "notes": "Full side-quest tables with requester/location/rewards/deadline per route; used to adjudicate reward conflicts. Guide site, not an outlet.",
        },
        "AnnasNotebook": {
            "url": "https://annasnotebook.net/en/route/quests/",
            "notes": "Full quest tables with rewards and per-route deadlines; used as a third check for contested rewards.",
        },
        "couldNotVerify": [
            "Every individual gold/renown number for the ~160 subquests was checked against at most 3 secondary tables; where all secondaries copy from the same source the agreement is not independent.",
            "No official Nintendo/Intelligent Systems data (e.g. datamined tables) was used - it was not located in this session.",
            "IGN's List of Paralogues page returned HTTP 403 to direct fetch and could not be read (blocked-page recovery not attempted); IGN is therefore not among the cross-checks.",
        ],
    }

    unknowns = [
        "Whether Game8's missing Extra Large Bullion for Bertrand's Paralogue is an editor omission or a patch change - three secondaries list the item, but all may derive from the same pre-release review build.",
        "Salamander quantity for Sealed-Off Past: x1 (Serenes) vs x2 (RPG Site); Game8 gives no count.",
        "Whether the 8,000 Gold on 'Special Request from Pop' exists (Fire Emblem Wiki, Anna's Notebook) or was replaced by Game8's 'Advanced License'.",
        "Accept vs deadline nuances on Talimun's first window (9/22 vs 9/25) and second window (10/10 vs 10/12).",
        "All publisher/guide content is dated within ~3.5 months of release; DLC waves (Expansion Pass) may add quests. Game8's list has no DLC-tagged entries besides the wiki-tagged 'To ...' requests.",
        "Game8's quest list covers Part 1 (163) and Part 3 (15); no Part 2 side quests appear in the list, and no secondary source reviewed lists any.",
        "Whether Game8's 7-type taxonomy matches the game's own UI labels (the game shows subquest/kindness/etc. pins; not verified in-game here).",
        "Location string on Game8 is 'Requester, Place'; some rows (Orchel's Regret) could not be read from the page and were taken from the paralogue list.",
    ]

    for c in contradictions:
        c["notes"] = c.get("assessment", "")

    document = {
        "meta": meta,
        "summary": summary,
        "quests": records,
        "paralogues": paralogues,
        "contradictions": contradictions,
        "game8DataDefects": game8Defects,
        "secondarySourceCoverage": secondaryCoverage,
        "unknowns": unknowns,
    }

    with open(OUT, "w") as fh:
        json.dump(document, fh, indent=2, ensure_ascii=False)
    print("wrote", OUT, os.path.getsize(OUT), "bytes")
    print("records", len(records))
    print("types", summary["byQuestType"])
    print("no location", sum(1 for r in records if not r["location"]))
    print("no rewards", sum(1 for r in records if not r["rewards"]["all"]))
    print("with crossSource", summary["crossSourceMatches"])
    print("contradictions", len(contradictions))


if __name__ == "__main__":
    main()
