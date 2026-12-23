# Fire Emblem: Fortune's Weave — side quests dataset

Research run: 2026-12-23. Game released 2026-09-17. All notes below are as of that date.

## Files

| File | What it is |
|------|-------------|
| `fefw_data.json` | The deliverable. `meta`, `summary`, `quests` (178), `paralogues` (9), `contradictions` (16), `game8DataDefects`, `secondarySourceCoverage`, `unknowns`. |
| `build_fefw_data.py` | Parser + cross-checker that produced `fefw_data.json`. Needs `sources/` and the 158 cached Game8 quest pages. |
| `sources/` | Raw evidence: Game8 quest API JSON, the two Game8 list pages (paralogues, perform), Fire Emblem Wiki quest table, Serenes Forest paralogues, Polygon paralogues, SRPG Guides, Anna's Notebook. |

## How Game8's list was obtained (the page is JS-rendered)

`/archives/618792` loads its table from a React collection-browser component. The table data is not in the HTML; it comes from:

```
https://game8.co/api/tool_structural_mappings/868.json?updatedAt=1792056909
```

That returns all 178 quest rows (type, part, per-route chapter columns, requester, objective) as JSON. Rewards, location and calendar deadlines are *not* in it — those were read from the 158 individual quest pages linked from each row.

Game8's chapter string (`chapterstart`) mislabels route letters on 11 rows (the letters run off whichever routes are in the array, not the actual routes). The per-route columns are correct; `chapterOrTimingPerRoute` is the field to use. Four rows also put a deadline date in a route column the quest doesn't run on (three Cai-only requests show 11/27 under Leda; "My Late Sister's Accessory" shows dates in all four columns). Both are flagged per-record in `dataQuality` and listed in `game8DataDefects`.

Cross-check: 133 of 178 rows matched a Fire Emblem Wiki table row by name (others differ only in spelling, e.g. "Dance for Barsk Post Town" vs "Barsk Port Town").

## Counts

| questType | n | notes |
|---|---|---|
| Subquest | 88 | includes the 4 Drink Recipe quests and "Dance at the Tavern" (Game8 files these as Subquest; the wiki files them as Perform) |
| Kindness | 26 | Cai only |
| Perform | 21 | Leda only in Part 1 (19); two Part 3 "Dance for Rebuilt ..." are on all routes |
| Send Supplies | 14 | Theodora only |
| Recruitment | 12 | reward is the recruit; character in `recruitableCharacter` |
| Paralogue | 9 | see `paralogues` |
| Challenge Letter | 8 | Dietrich only; the 9th (Aguirre) Game8 mis-files as Subquest |

Part 1: 163 · Part 3: 15. No Part 2 side quests in either source.

## Contradictions (full text in `fefw_data.json`)

Game8 likely wrong / incomplete:

- Bertrand's Paralogue (Friendly Match with Brigid's King) — Game8 omits **Extra Large Bullion**; 3 secondaries list it.
- "Dance for Regia" — Game8: 200 Renown, no items; 3 secondaries: 180 Renown, Gift Box + Vegetable Crate.
- "Defeat the Rampaging Golems" — 90 (Game8) vs 80 (3 secondaries).
- "A Sword of Deadly Renown" — 50 (Game8) vs 30 (3 secondaries).
- "Dread Warrior Challenge - Cabaye" — 50 (Game8) vs 150 (3 secondaries; all other challenges pay 150).
- "Primal Crystal" — Game8 reward literally "TBD"; others: Order's Staff.
- Dietrich's Paralogue on Leda's route — Game8 gives accept window 10/16–11/1; Polygon and RPG Site give accept 10/16–10/22, mission 11/1.
- "Dread Warrior Challenge - Aguirre" and the Tavern/Drink-Recipes block — questType differences vs the wiki.

Others wrong / unresolved: FE Wiki swaps the item rewards of "Can't Stay Home" and "The Divine Sovereign's Secret" (Game8 + SRPG Guides agree); Salamander x1 vs x2 for Sealed-Off Past; RPG Site's 9/8 (Leda) and 10/22 (Cai) paralogue start dates against Game8/Serenes/Polygon's 9/9 and 10/23; Talimun's first window end 9/22 vs 9/25; "Special Request from Pop" 8,000 Gold.

## What could not be verified

- IGN's paralogue list returned 403 and was not read.
- No datamined/first-party data was used.
- Several guide sites may share a common origin for rewards, so agreement among them is not fully independent.
- DLC/Expansion Pass quests are not in Game8's list; Fire Emblem Wiki tags "To Leda, the Famed Musician" as DLC.
