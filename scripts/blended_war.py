"""Optional historical JEFFBAGWELL WAR, Neil Paine (MIT repository).

Only the author's combined estimates are imported, not standalone upstream provider
columns. The published values are per 162 scheduled team games. The derived
season estimate reverses that normalization using the source's schedule field.
"""
import csv
from collections import defaultdict
from math import isfinite

COMMIT = "1c8c3084d62112efdaa7054125af3cd01003e38d"
URL = f"https://raw.githubusercontent.com/Neil-Paine-1/MLB-WAR-data-historical/{COMMIT}/jeffbagwell_war_historical_2025.csv"
SOURCE = f"https://github.com/Neil-Paine-1/MLB-WAR-data-historical/tree/{COMMIT}"
def num(v):
    try:
        f=float(v)
        return f if isfinite(f) else None
    except (ValueError,TypeError):
        return None

def read_rows(path):
    data=defaultdict(list)
    with path.open(encoding='utf-8-sig',newline='') as f:
        r=csv.DictReader(f)
        needed={'key_bbref','year_ID','franch_ID','stint_ID','sched','bwar162','pwar162','g_bat','g_pitch'}
        if not needed.issubset(r.fieldnames or []):
            raise ValueError('Unexpected WAR source columns')
        seen=set()
        for row in r:
            year=num(row['year_ID'])
            if year is None or year!=int(year) or not 1901<=year<=2025 or not row['key_bbref'] or not row['franch_ID']:
                continue
            key=(row['key_bbref'],int(year))
            stint=(key,row['franch_ID'],row['stint_ID'])
            if stint in seen:
                # Reject ambiguous duplicate stints instead of summing twice.
                data[key].append(None)
                continue
            seen.add(stint)
            data[key].append(row)
    if len(data)<50000:
        raise ValueError('Unexpected WAR source coverage')
    return data

def attach(samples, player_id, year, club_franchises, bat, pitch, splits):
    rows=samples.get((player_id,year),[])
    if not rows or any(r is None for r in rows): return False
    # Match documented player ID and verify every franchise against recorded teams.
    if {r['franch_ID'] for r in rows}!=set(club_franchises.values()): return False
    matched=False
    for role,target,metric,games in [('bat',bat,'bwar162','g_bat'),('pitch',pitch,'pwar162','g_pitch')]:
        if target is None: continue
        relevant=[r for r in rows if num(r[games]) is not None and num(r[games])>0]
        if not relevant: continue
        if any(num(r[metric]) is None or num(r['sched']) is None or not 0<num(r['sched'])<=180 for r in relevant): continue
        values=[(r,num(r[metric]),num(r['sched'])) for r in relevant]
        target['jb_war']=round(sum(v*s/162 for _,v,s in values),3)
        target['jb_war162']=round(sum(v for _,v,_ in values),3)
        matched=True
        for club,franchise in club_franchises.items():
            subset=[(v,s) for r,v,s in values if r['franch_ID']==franchise]
            st=splits.get(club,{}).get(role)
            if st is not None and subset and list(club_franchises.values()).count(franchise)==1:
                st['jb_war']=round(sum(v*s/162 for v,s in subset),3)
                st['jb_war162']=round(sum(v for v,_ in subset),3)
    return matched
