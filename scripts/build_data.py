#!/usr/bin/env python3
"""Build season and career assets from the SABR Lahman Database, CC BY-SA 3.0."""
import argparse
from collections import defaultdict
import csv
from datetime import date
import io
import json
from pathlib import Path
import re
import shutil
import tempfile
from urllib.request import Request, urlopen
from zipfile import ZipFile, BadZipFile

import retrosheet
import advanced_analytics as advanced
import blended_war
import savant_ids

RELEASE = "2025"
COMMIT = "b5e7327707fff91ff3bdcbe1f6892c8c5015cf1d"
ARCHIVE = f"https://codeload.github.com/corbtastik/lahman-baseball-db/zip/{COMMIT}"
OUTPUT = Path(__file__).resolve().parents[1] / "public/baseball"
LICENSE = "https://creativecommons.org/licenses/by-sa/3.0/"
# Scope to the AL, NL and five historical major leagues in the licensed Lahman release.
# The separately licensed Seamheads material can be added after a permissions review.
LEAGUES = {"AL", "NL", "AA", "UA", "PL", "FL", "NA"}
DIVISIONS = {"E": "East", "C": "Central", "W": "West"}
POSITIONS = ["P", "C", "1B", "2B", "3B", "SS", "LF", "CF", "RF", "DH"]
BAT_FIELDS = ("G", "AB", "R", "H", "2B", "3B", "HR", "RBI", "SB", "BB", "SO", "HBP", "SH", "SF", "IBB", "CS", "GIDP")
PITCH_FIELDS = ("G", "GS", "W", "L", "SV", "IPouts", "H", "ER", "HR", "BB", "SO", "HBP", "BFP", "R", "IBB", "WP", "BK", "SH", "SF")


def integer(value):
    return int(value) if value and value.strip() else None


def aggregate(rows, fields):
    if not rows:
        return None
    output = {}
    for field in fields:
        values = [integer(row.get(field)) for row in rows]
        if all(value is not None for value in values):
            output[field] = sum(values)
    return output


def ratio(up, down):
    return round(up / down, 5) if up is not None and down is not None and down > 0 else None


def calculate_batting(rows):
    fields = BAT_FIELDS + (("PA",) if rows and "PA" in rows[0] else ())
    b = aggregate(rows, fields)
    if b is None:
        return None
    result = {field.lower(): value for field, value in b.items()}
    if all(field in b for field in ("AB", "BB", "HBP", "SH", "SF")):
        pa = b.get("PA", b["AB"] + b["BB"] + b["HBP"] + b["SH"] + b["SF"])
        # Lahman does not separately supply catcher's interference.
        result.update(pa=pa, bb_rate=ratio(b["BB"], pa), k_rate=ratio(b.get("SO"), pa))
    if all(field in b for field in ("H", "AB")):
        result["avg"] = ratio(b["H"], b["AB"])
        if all(field in b for field in ("2B", "3B", "HR")):
            bases = b["H"] + b["2B"] + 2 * b["3B"] + 3 * b["HR"]
            result.update(slg=ratio(bases, b["AB"]), iso=ratio(bases - b["H"], b["AB"]))
        if all(field in b for field in ("BB", "HBP", "SF")):
            result["obp"] = ratio(b["H"] + b["BB"] + b["HBP"], b["AB"] + b["BB"] + b["HBP"] + b["SF"])
        if result.get("slg") is not None and result.get("obp") is not None:
            result["ops"] = round(result["slg"] + result["obp"], 5)
        if all(field in b for field in ("HR", "SO", "SF")):
            result["babip"] = ratio(b["H"] - b["HR"], b["AB"] - b["SO"] - b["HR"] + b["SF"])
    return {key: value for key, value in result.items() if value is not None}


def fip_component(totals):
    if not totals or not all(field in totals for field in ("HR", "BB", "HBP", "SO", "IPouts")):
        return None
    return ratio(3 * (13 * totals["HR"] + 3 * (totals["BB"] + totals["HBP"]) - 2 * totals["SO"]), totals["IPouts"])


def calculate_pitching(rows, constant=None):
    p = aggregate(rows, PITCH_FIELDS)
    if p is None:
        return None
    result = {field.lower(): value for field, value in p.items()}
    outs = p.get("IPouts")
    if "ER" in p:
        result["era"] = ratio(27 * p["ER"], outs)
    if "H" in p and "BB" in p:
        result["whip"] = ratio(3 * (p["H"] + p["BB"]), outs)
    if "SO" in p and "BB" in p:
        result["kbb_rate"] = ratio(p["SO"] - p["BB"], p.get("BFP"))
    component = fip_component(p)
    if constant is not None and component is not None:
        result["fip"] = round(component + constant, 5)
    return {key: value for key, value in result.items() if value is not None}


def read_csv(archive, filename):
    paths = [name for name in archive.namelist() if name == filename or name.endswith("/" + filename)]
    if len(paths) != 1:
        raise ValueError(f"Expected exactly one {filename}")
    with archive.open(paths[0]) as file:
        yield from csv.DictReader(io.TextIOWrapper(file, encoding="utf-8-sig"))


def fields(row):
    return (int(row["yearID"]), row["teamID"], row["lgID"])


def dump(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(",", ":")) + "\n", encoding="utf-8")


def identity(row):
    name = " ".join(filter(None, (row["nameFirst"], row["nameLast"]))).strip()
    if not name:
        raise ValueError(f"Player {row['playerID']} has no name")
    try:
        birth = date(int(row["birthYear"]), int(row["birthMonth"]), int(row["birthDay"])).isoformat()
    except ValueError:
        birth = None
    return {
        "id": row["playerID"], "name": name, "bats": row["bats"] or None,
        "throws": row["throws"] or None, "birth": birth,
        "debut": row["debut"] or None, "finalGame": row["finalGame"] or None,
    }


def generate(archive, output, retro_archive=None, war_archive=None, register_archive=None):
    teams = {}
    seasons = defaultdict(list)
    people = {}
    retro_clubs = {}
    for row in read_csv(archive, "People.csv"):
        player_id = row["playerID"]
        if not re.fullmatch(r"[a-z0-9]{3,16}", player_id) or player_id in people:
            raise ValueError(f"Unexpected or duplicate player identifier: {player_id}")
        # A small number of identities belong only to separately licensed leagues.
        people[player_id] = row
    for row in read_csv(archive, "Teams.csv"):
        year, team, league = fields(row)
        if league not in LEAGUES:
            continue
        key = (year, team, league)
        if key in teams:
            raise ValueError(f"Duplicate team: {key}")
        team_record = {
            "id": team, "franchise": row["franchID"], "name": row["name"],
            "league": league, "division": DIVISIONS.get(row["divID"]), "park": row["park"] or None,
            "w": integer(row["W"]), "l": integer(row["L"]), "games": integer(row["G"]),
            "rs": integer(row["R"]), "ra": integer(row["RA"]),
        }
        teams[key] = team_record
        seasons[year].append(team_record)
        if year == 2025:
            retro_clubs[row["teamIDretro"]] = team_record

    data = defaultdict(lambda: {"bat": [], "pitch": [], "clubs": {}, "salary": {}})
    salaries = defaultdict(dict)
    for row in read_csv(archive, "Salaries.csv"):
        year, team, league = fields(row)
        if (year, team, league) not in teams:
            continue
        value = integer(row["salary"])
        if value is None:
            continue
        player_id = row["playerID"]
        existing = salaries[(year, team, league)].setdefault(player_id, value)
        if existing != value:
            raise ValueError(f"Conflicting salary for {player_id}, {year}, {team}")
        data[(year, player_id)]["salary"][team] = value
    for key, record in teams.items():
        included = salaries.get(key)
        record["salary"] = {"total": sum(included.values()), "count": len(included)} if included else None

    for filename, role in (("Appearances.csv", None), ("Batting.csv", "bat"), ("Pitching.csv", "pitch")):
        for row in read_csv(archive, filename):
            year, team, league = fields(row)
            if (year, team, league) not in teams:
                continue
            entry = data[(year, row["playerID"])]
            club = entry["clubs"].setdefault(team, {})
            if role:
                entry[role].append(row)
            else:
                for position in POSITIONS:
                    count = integer(row.get("G_" + position.lower()))
                    if count:
                        club[position] = club.get(position, 0) + count

    if sorted(seasons) != list(range(1871, 2026)) or len(seasons[2025]) != 30:
        raise ValueError("Unexpected Lahman season or franchise coverage")
    observed_through = None
    if retro_archive:
        teams_2026, appearances, observed_through = retrosheet.load(retro_archive, read_csv, retro_clubs, people, data)
        seasons[retrosheet.YEAR] = teams_2026
        for team, dates in appearances.items():
            dump(output / "appearances" / f"{retrosheet.YEAR}-{team}.json",
                 {date: sorted(ids) for date, ids in sorted(dates.items())})

    # Lahman fielding counts: retain position-level observations and never fill blanks with zero.
    for row in read_csv(archive, 'Fielding.csv'):
        year, team, league = fields(row)
        pos = row['POS']
        key = (year, row['playerID'])
        if (year, team, league) not in teams or key not in data or team not in data[key]['clubs'] or pos not in (*POSITIONS, 'OF') or pos == 'DH':
            continue
        target = data[key].setdefault('defense', {}).setdefault(team, {}).setdefault(pos, {})
        for out, field in [('outs','InnOuts'),('po','PO'),('a','A'),('e','E'),('dp','DP')]:
            value = integer(row.get(field))
            if out not in target: target[out] = value
            elif target[out] is None or value is None: target[out] = None
            else: target[out] += value

    pitch_by_year = defaultdict(list)
    bat_by_year = defaultdict(list)
    for (year, _), entry in data.items():
        pitch_by_year[year].extend(entry["pitch"])
        bat_by_year[year].extend(entry["bat"])
    fip_constants = {}
    for year, rows in pitch_by_year.items():
        totals = aggregate(rows, PITCH_FIELDS)
        component = fip_component(totals)
        if component is not None and "ER" in totals:
            fip_constants[year] = ratio(27 * totals["ER"], totals["IPouts"]) - component

    bat_context = {y: advanced.batting(calculate_batting(rows), y) for y, rows in bat_by_year.items()}
    pitch_context = {y: advanced.pitching(calculate_pitching(rows, fip_constants.get(y))) for y, rows in pitch_by_year.items()}
    def batting_metrics(rows, y):
        return advanced.context(advanced.batting(calculate_batting(rows), y), bat_context.get(y), 'bat')
    def pitching_metrics(rows, y):
        return advanced.context(advanced.pitching(calculate_pitching(rows, fip_constants.get(y))), pitch_context.get(y), 'pitch')

    war_rows = {}
    if war_archive:
        try:
            war_rows = blended_war.read_rows(war_archive)
        except (OSError, ValueError, csv.Error) as exc:
            print(f'Optional historical WAR unavailable: {exc}')
    war_matched = defaultdict(int)
    franchise_by_club = {(y,t['id']): t['franchise'] for y, records in seasons.items() for t in records}
    careers = {}
    by_season = defaultdict(list)
    for (year, player_id), entry in sorted(data.items()):
        if not entry["clubs"]:
            continue
        if player_id not in careers:
            careers[player_id] = {**identity(people[player_id]), "seasons": []}
        position_counts = defaultdict(int)
        for positions in entry["clubs"].values():
            for position, count in positions.items():
                position_counts[position] += count
        ordered = sorted(position_counts, key=lambda p: (-position_counts[p], POSITIONS.index(p)))
        splits = {}
        for team in entry["clubs"] if len(entry["clubs"]) > 1 else ():
            splits[team] = {
                "bat": batting_metrics([row for row in entry["bat"] if row["teamID"] == team], year),
                "pitch": pitching_metrics([row for row in entry["pitch"] if row["teamID"] == team], year),
            }
        stats = {
            "year": year, "clubs": {team: list(positions) for team, positions in entry["clubs"].items()},
            "positions": ordered,
            "bat": batting_metrics(entry["bat"], year),
            "pitch": pitching_metrics(entry["pitch"], year),
            "salary": entry["salary"],
        }
        if war_rows and 1901 <= year <= 2025:
            bbref = people[player_id].get("bbrefID")
            clubs = {c: franchise_by_club.get((year,c)) for c in entry["clubs"]}
            if bbref and all(clubs.values()) and blended_war.attach(war_rows,bbref,year,clubs,stats["bat"],stats["pitch"],splits):
                war_matched[year] += 1
        if splits:
            stats["splits"] = splits
        if entry.get("defense"):
            stats["defense"] = entry["defense"]
        careers[player_id]["seasons"].append(stats)
        by_season[year].append({
            "id": player_id, "name": careers[player_id]["name"],
            "birthYear": integer(people[player_id]["birthYear"]),
            **{key: value for key, value in stats.items() if key != "year"},
        })

    for year, records in sorted(seasons.items()):
        player_records = sorted(by_season[year], key=lambda p: (p["name"].casefold(), p["id"]))
        source = {"name": "SABR Lahman 2025", "release": "2026-01-02", "url": "https://sabr.org/lahman-database/"}
        if year == retrosheet.YEAR:
            source = {"name": "Retrosheet", "release": retrosheet.RELEASE, "url": "https://www.retrosheet.org/fall2026release.html",
                      "notice": retrosheet.NOTICE, "through": observed_through}
        dump(output / "season" / f"{year}.json", {"year": year, "source": source, "teams": records, "players": player_records})
    buckets = defaultdict(dict)
    search = []
    for player_id, record in careers.items():
        buckets[player_id[:2]][player_id] = record
        search.append([player_id, record["name"], record["seasons"][0]["year"], record["seasons"][-1]["year"]])
    for prefix, records in buckets.items():
        dump(output / "career" / f"{prefix}.json", records)
    franchise_history = defaultdict(list)
    for year, records in sorted(seasons.items()):
        for record in records:
            franchise_history[record["franchise"]].append({"year": year, **record})
    for franchise, records in franchise_history.items():
        dump(output / "franchise" / f"{franchise}.json", records)
    mlbam = {}
    if register_archive:
        try:
            with ZipFile(register_archive) as register:
                mlbam = savant_ids.crosswalk(register, people, careers)
        except (OSError, ValueError, csv.Error, BadZipFile) as exc:
            print(f"Optional Chadwick ID crosswalk unavailable: {exc}")
    dump(output / "mlbam-map.json", {"source": savant_ids.SOURCE, "ids": mlbam})
    print(f"Matched {len(mlbam)} MLBAM identities")
    dump(output / "index.json", {
        "seasons": sorted(seasons), "release": RELEASE, "license": LICENSE, "dataVersion": COMMIT,
        "salarySeasons": sorted({year for year, _, _ in salaries}),
        "warCoverage": {"source": blended_war.SOURCE, "matched": dict(war_matched)},
        "franchises": sorted(seasons[max(seasons)], key=lambda team: team["name"]),
        "players": sorted(search, key=lambda p: (p[1].casefold(), p[0])),
    })
    print(f"Built {len(seasons)} seasons, {len(careers)} players and {len(seasons[max(seasons)])} current franchises")


def fetch(url, target):
    with urlopen(Request(url, headers={"User-Agent": "FrontOfficeIQ data build"}), timeout=60) as response:
        with target.open("wb") as file:
            shutil.copyfileobj(response, file)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", type=Path, help="Use a local copy of the pinned CSV archive")
    parser.add_argument("--retrosheet-archive", type=Path, help="Use a local copy of the pinned Retrosheet CSV archive")
    parser.add_argument("--war-file", type=Path, help="Use an authorized local copy of the pinned historical WAR CSV")
    parser.add_argument("--register-file", type=Path, help="Use a local copy of the pinned Chadwick Register archive")
    parser.add_argument("--skip-register", action="store_true", help="Skip optional MLBAM crosswalk")
    parser.add_argument("--skip-war", action="store_true", help="Skip optional historical blended WAR")
    parser.add_argument("--output", type=Path, default=OUTPUT)
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix="frontofficeiq-") as tempdir:
        fetched = Path(tempdir) / "lahman.zip"
        if args.archive is None:
            fetch(ARCHIVE, fetched)
        retro_archive = args.retrosheet_archive or Path(tempdir) / "retrosheet.zip"
        if args.retrosheet_archive is None:
            fetch(retrosheet.URL, retro_archive)
        war_archive = None
        if not args.skip_war:
            war_archive = args.war_file or Path(tempdir) / "blended-war.csv"
            if args.war_file is None:
                try:
                    fetch(blended_war.URL, war_archive)
                except (OSError, ValueError) as exc:
                    print(f"Optional blended WAR download unavailable: {exc}")
                    war_archive = None
        register_archive = None
        if not args.skip_register:
            register_archive = args.register_file or Path(tempdir) / "register.zip"
            if args.register_file is None:
                try:
                    fetch(savant_ids.URL, register_archive)
                except (OSError, ValueError) as exc:
                    print(f"Optional Chadwick download unavailable: {exc}")
                    register_archive = None
        with ZipFile(args.archive or fetched) as archive:
            built = Path(tempdir) / "baseball"
            generate(archive, built, retro_archive, war_archive, register_archive)
        # Retain the prior build when source validation fails.
        args.output.mkdir(parents=True, exist_ok=True)
        shutil.copytree(built, args.output, dirs_exist_ok=True)


if __name__ == "__main__":
    main()
