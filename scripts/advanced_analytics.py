"""Independent box-score analytics. Seasonal wOBA coefficients: FanGraphs Guts, 2026-12-14."""
from math import isfinite

# year: league wOBA, scale, wBB, wHBP, w1B, w2B, w3B, wHR, R/PA
WEIGHTS = {
 2026:(.316,1.238,.698,.729,.890,1.261,1.596,2.049,.118),
 2025:(.313,1.232,.691,.722,.882,1.252,1.584,2.037,.118),
 2024:(.310,1.242,.689,.720,.882,1.254,1.590,2.050,.117),
 2023:(.318,1.204,.696,.726,.883,1.244,1.569,2.004,.122),
 2022:(.310,1.259,.689,.720,.884,1.261,1.601,2.072,.114),
 2021:(.314,1.209,.692,.722,.879,1.242,1.568,2.007,.121),
 2020:(.320,1.185,.699,.728,.883,1.238,1.558,1.979,.125),
 2019:(.320,1.157,.690,.719,.870,1.217,1.529,1.940,.126),
 2018:(.315,1.226,.690,.720,.880,1.247,1.578,2.031,.117),
 2017:(.321,1.185,.693,.723,.877,1.232,1.552,1.980,.122),
 2016:(.318,1.212,.691,.721,.878,1.242,1.569,2.015,.118),
 2015:(.313,1.251,.687,.718,.881,1.256,1.594,2.065,.112),
 2014:(.310,1.304,.689,.722,.892,1.283,1.635,2.135,.107),
 2013:(.314,1.277,.690,.722,.888,1.271,1.616,2.101,.110),
 2012:(.315,1.245,.691,.722,.884,1.257,1.593,2.058,.114),
 2011:(.316,1.264,.694,.726,.890,1.270,1.611,2.086,.112),
 2010:(.321,1.251,.701,.732,.895,1.270,1.608,2.072,.115),
 2009:(.329,1.210,.707,.737,.895,1.258,1.585,2.023,.120),
 2008:(.328,1.211,.708,.739,.896,1.259,1.587,2.024,.120),
}

def has(s,*keys):
    return all(isinstance(s.get(k),(int,float)) and isfinite(s[k]) for k in keys)

def put(s,key,n,d=1):
    if d>0 and isfinite(n) and isfinite(d):
        s[key]=round(n/d,5)

def batting(s,year):
    if not s: return s
    if has(s,'h','2b','3b','hr'):
        s['1b']=s['h']-s['2b']-s['3b']-s['hr']
        s['tb']=s['h']+s['2b']+2*s['3b']+3*s['hr']
    if has(s,'sb','cs'):
        put(s,'sb_rate',s['sb'],s['sb']+s['cs'])
    if has(s,'bb','so'): put(s,'bb_k',s['bb'],s['so'])
    if has(s,'hr','pa'): put(s,'hr_rate',s['hr'],s['pa'])
    if has(s,'h','bb','tb','ab'):
        put(s,'rc_basic',(s['h']+s['bb'])*s['tb'],s['ab']+s['bb'])
    if year in WEIGHTS and has(s,'ab','bb','ibb','hbp','sf','1b','2b','3b','hr'):
        league,scale,*rest=WEIGHTS[year]
        wb,wh,w1,w2,w3,whr,rpa=rest
        den=s['ab']+s['bb']-s['ibb']+s['hbp']+s['sf']
        num=wb*(s['bb']-s['ibb'])+wh*s['hbp']+w1*s['1b']+w2*s['2b']+w3*s['3b']+whr*s['hr']
        if den>0 and 0<=s['ibb']<=s['bb'] and s['1b']>=0:
            s['woba_den']=den
            s['woba_num']=round(num,6)
            put(s,'woba',num,den)
            if has(s,'pa') and s['pa']>0:
                wraa=(num/den-league)/scale*s['pa']
                put(s,'wraa',wraa)
                put(s,'wrc',wraa+rpa*s['pa'])
    return s

def pitching(s):
    if not s: return s
    if has(s,'ipouts'):
        for raw,k in [('so','k9'),('bb','bb9'),('hr','hr9'),('h','h9')]:
            if has(s,raw): put(s,k,27*s[raw],s['ipouts'])
    if has(s,'so','bb'): put(s,'k_bb',s['so'],s['bb'])
    if has(s,'bfp'):
        if has(s,'so'): put(s,'k_rate',s['so'],s['bfp'])
        if has(s,'bb'): put(s,'bb_rate',s['bb'],s['bfp'])
    if has(s,'h','hr','ab','so','sf'):
        put(s,'babip',s['h']-s['hr'],s['ab']-s['so']-s['hr']+s['sf'])
    return s

def context(s,baseline,role):
    if not s or not baseline: return s
    if role=='bat':
        if has(s,'obp','slg') and has(baseline,'obp','slg') and baseline['obp']>0 and baseline['slg']>0:
            put(s,'ops_index',100*(s['obp']/baseline['obp']+s['slg']/baseline['slg']-1))
        if has(s,'wrc','pa') and s['pa']>0 and has(baseline,'wrc','pa') and baseline['pa']>0 and baseline['wrc']>0:
            put(s,'wrc_index',100*s['wrc']/s['pa'],baseline['wrc']/baseline['pa'])
    else:
        for k in ['era','fip']:
            if has(s,k) and has(baseline,k): put(s,k+'_index',100*s[k],baseline[k])
    return s
