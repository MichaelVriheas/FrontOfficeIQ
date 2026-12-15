"""Chadwick Register player ID crosswalk (ODC-BY 1.0), pinned public release."""
import csv
import io
from collections import defaultdict
COMMIT="836c6e8ad3904d175a6efa858eccc54a59bb8b53"
URL=f"https://codeload.github.com/chadwickbureau/register/zip/{COMMIT}"
SOURCE=f"https://github.com/chadwickbureau/register/tree/{COMMIT}"

def crosswalk(archive, people, careers):
    bb, retro = defaultdict(set), defaultdict(set)
    for pid, person in people.items():
        if pid not in careers: continue
        if person.get("bbrefID"): bb[person["bbrefID"]].add(pid)
        if person.get("retroID"): retro[person["retroID"]].add(pid)
    matches=defaultdict(set)
    paths=[p for p in archive.namelist() if "/data/people-" in p and p.endswith(".csv")]
    if len(paths)!=16: raise ValueError("Unexpected Chadwick archive shards")
    for path in paths:
        with archive.open(path) as f:
            reader=csv.DictReader(io.TextIOWrapper(f,encoding="utf-8-sig"))
            if not {"key_mlbam","key_bbref","key_retro"}.issubset(reader.fieldnames or []):
                raise ValueError("Missing register ID columns")
            for row in reader:
                mlb=row["key_mlbam"]
                if not mlb.isdigit() or int(mlb)<=0: continue
                candidates=bb.get(row["key_bbref"],set()) | retro.get(row["key_retro"],set())
                matches[mlb].update(candidates)
    unique={k:next(iter(v)) for k,v in matches.items() if len(v)==1}
    reverse=defaultdict(set)
    for k,v in unique.items(): reverse[v].add(k)
    return {k:v for k,v in unique.items() if len(reverse[v])==1}
