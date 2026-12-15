"""Normalize the explicitly pinned Retrosheet regular-season release."""
from collections import Counter, defaultdict
from datetime import datetime
from hashlib import sha256
from zipfile import ZipFile

YEAR = 2026
RELEASE = "2026-12-11"
URL = "https://www.retrosheet.org/downloads/2026/2026csvs.zip"
DIGEST = "6d63c69145d9bb09c61299c18c2db3b14d8bb9cf8ff57350c81729ff24d68ed5"
NOTICE = ("The information used here was obtained free of charge from and is copyrighted by Retrosheet. "
          "Interested parties may contact Retrosheet at \"www.retrosheet.org\".")
BAT = dict(AB="b_ab", R="b_r", H="b_h", HR="b_hr", RBI="b_rbi", SB="b_sb",
           BB="b_w", SO="b_k", HBP="b_hbp", SH="b_sh", SF="b_sf", PA="b_pa")
BAT.update({"2B": "b_d", "3B": "b_t", "IBB": "b_iw", "CS": "b_cs", "GIDP": "b_gdp"})
PITCH = dict(IPouts="p_ipouts", H="p_h", ER="p_er", HR="p_hr", BB="p_w",
             SO="p_k", HBP="p_hbp", BFP="p_bfp", R="p_r", IBB="p_iw", WP="p_wp", BK="p_bk", SH="p_sh", SF="p_sf")
POSITIONS = dict(zip("123456789", ("P", "C", "1B", "2B", "3B", "SS", "LF", "CF", "RF")))


def verify_archive(path):
    with path.open("rb") as stream:
        actual = sha256()
        while chunk := stream.read(1024 * 1024):
            actual.update(chunk)
    if actual.hexdigest() != DIGEST:
        raise ValueError("Retrosheet archive checksum changed. Review the replacement release before publishing.")


def regular_rows(rows, games):
    for row in rows:
        if row["gametype"] == "regular" and row.get("stattype", "value") == "value":
            if row["gid"] not in games or row["team"] not in games[row["gid"]][:2]:
                raise ValueError(f"Unknown club or game in {row['gid']}")
            yield row


def load(path, read_csv, previous_clubs, people, data):
    verify_archive(path)
    with ZipFile(path) as archive:
        def rows(kind):
            return read_csv(archive, f"{YEAR}{kind}.csv")

        identities = {}
        matches = defaultdict(list)
        for player_id, person in people.items():
            retro = person["retroID"]
            if retro:
                matches[retro].append(player_id)
        for row in rows("allplayers"):
            retro = row["id"]
            if retro in identities:
                continue
            candidates = matches[retro]
            if len(candidates) > 1:
                raise ValueError(f"Ambiguous Retrosheet player ID {retro} in {YEAR}")
            if candidates:
                identities[retro] = candidates[0]
                continue
            player_id = "retro" + retro
            if player_id in people:
                raise ValueError(f"Conflicting player ID {player_id}")
            identities[retro] = player_id
            people[player_id] = dict(playerID=player_id, retroID=retro, nameFirst=row["first"], nameLast=row["last"],
                birthYear="", birthMonth="", birthDay="", bats=row["bat"], throws=row["throw"], debut="", finalGame="")

        clubs = {code: {**previous, "park": None, "salary": None, "w": 0, "l": 0,
                        "games": 0, "rs": 0, "ra": 0} for code, previous in previous_clubs.items()}
        clubs["ANA"]["name"] = "Los Angeles Angels"
        games = {}
        for row in rows("gameinfo"):
            if row["gametype"] != "regular":
                continue
            gid, visit, home = row["gid"], row["visteam"], row["hometeam"]
            if gid in games or visit == home or row["season"] != str(YEAR):
                raise ValueError(f"Unexpected game {gid}")
            when = datetime.strptime(row["date"], "%Y%m%d").date().isoformat()
            games[gid] = (visit, home, when)
            for code, own, opp in ((visit,"vruns","hruns"), (home,"hruns","vruns")):
                club = clubs[code]
                club["games"] += 1
                club["w"] += int(row["wteam"] == code)
                club["l"] += int(row["lteam"] == code)
                club["rs"] += int(row[own])
                club["ra"] += int(row[opp])
        if len(games) != 2429 or len(clubs) != 30 or any(c["games"] not in (161, 162) or c["w"] + c["l"] != c["games"] for c in clubs.values()):
            raise ValueError(f"Unexpected Retrosheet regular-season team/game coverage ({len(games)} games)")

        appearances = defaultdict(lambda: defaultdict(set))
        fielding = defaultdict(Counter)
        def entry(row):
            pid = identities[row["id"]]
            code = clubs[row["team"]]["id"]
            date = games[row["gid"]][2]
            appearances[code][date].add(pid)
            record = data[(YEAR, pid)]
            position = record["clubs"].setdefault(code, {})
            return record, position, code

        for role, kind, columns in (("bat", "batting", BAT), ("pitch", "pitching", PITCH)):
            seen = set()
            for row in regular_rows(rows(kind), games):
                token = (row["gid"], row["team"], row["id"])
                if token in seen:
                    raise ValueError(f"Duplicate player-game in {kind}: {token}")
                seen.add(token)
                record, position, code = entry(row)
                counts = {key: row.get(column, "") for key, column in columns.items()}
                counts.update(teamID=code, G="1")
                if role == "pitch":
                    counts.update({key: str(int(row[col] == "1")) for key,col in
                                   (("GS","p_gs"),("W","wp"),("L","lp"),("SV","save"))})
                    position["P"] = position.get("P", 0) + 1
                elif row["dh"] == "1":
                    position["DH"] = position.get("DH", 0) + 1
                record[role].append(counts)

        for row in regular_rows(rows("fielding"), games):
            record, positions, code = entry(row)
            pos = POSITIONS.get(row["d_pos"])
            if not pos or pos == "P":
                continue
            positions[pos] = positions.get(pos, 0) + 1
            totals = fielding[(identities[row["id"]], code, pos)]
            for key, column in (("outs","d_ifouts"), ("po","d_po"), ("a","d_a"), ("e","d_e")):
                value = row[column]
                if value == "":
                    raise ValueError(f"Missing defensive count for {row['gid']}")
                totals[key] += int(value)
        for (pid, code, pos), totals in fielding.items():
            data[(YEAR, pid)].setdefault("defense", {}).setdefault(code, {})[pos] = dict(totals)
    return list(clubs.values()), appearances, max(game[2] for game in games.values())
