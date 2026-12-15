import { financialCoverageSummary } from './financial-reference.mjs';
import { heading, h } from './ui.mjs';

export function resources(index) {
  return heading('Data and methods', 'Coverage, formulas and MLB rule sources for the workspace.') + `
    <div class="grid">
    <section class="panel"><h2>Data coverage</h2>
      <p><a href="https://sabr.org/lahman-database/">SABR Lahman Baseball Database</a>, 2025 edition. Copyright 1996–2025 by SABR, via Sean Lahman. FrontOfficeIQ’s adapted data is shared under <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>.</p>
      <p>Regular-season statistics cover ${index.seasons[0]}–${index.seasons.at(-1)}. Coverage includes the AL, NL and historical AA, UA, PL, FL and NA. The source’s separately licensed Negro Leagues records are outside this release. Lahman salary records cover ${index.salarySeasons[0]}–${index.salarySeasons.at(-1)}.</p>
      <p>2026 statistics, defensive box scores and dated game appearances come from the <a href="https://www.retrosheet.org/fall2026release.html">December 11, 2026 Retrosheet release</a>. The information used here was obtained free of charge from and is copyrighted by Retrosheet. Interested parties may contact Retrosheet at <a href="https://www.retrosheet.org">www.retrosheet.org</a>.</p>
      <p>Additional salary snapshots: ${h(financialCoverageSummary())}. Published observations do not represent complete payrolls or legal roster membership. <a href="https://www.spotrac.com/mlb/">Spotrac financial research</a>.</p>
      <p>Season records aggregate supported team stints. Club associations show teams played for. A dash means an input is missing or the denominator is zero. Zero remains a recorded value.</p>
    </section>
    <section class="panel"><h2>Statistical formulas</h2>
      <p>AVG = H ÷ AB. OBP = (H + BB + HBP) ÷ (AB + BB + HBP + SF). SLG = total bases ÷ AB. OPS = OBP + SLG. ISO = (total bases − H) ÷ AB.</p>
      <p>Lahman PA is reconstructed from AB, BB, HBP, SH and SF. Retrosheet PA uses its recorded totals. BABIP = (H − HR) ÷ (AB − SO − HR + SF). Walk and strikeout rates divide by PA.</p>
      <p>ERA = 27 × earned runs ÷ outs. WHIP = 3 × (BB + H) ÷ outs. K−BB% = (SO − BB) ÷ batters faced. IP is displayed as innings and outs. FIP uses home runs, walks, hit batters and strikeouts per inning and a season constant that matches aggregate FIP to observed ERA across covered leagues.</p>
    </section>
    <section class="panel"><h2>Advanced analytics</h2><p>wOBA, wRAA and wRC use published seasonal coefficients for 2008–2026 from <a href="https://www.fangraphs.com/tools/guts?type=cn">FanGraphs Guts</a>. OPS and wRC indexes, ERA and FIP indexes compare to the covered season’s combined major-league averages without park adjustment. They are not official plus/minus metrics. Historical JB WAR is available when the optional Neil Paine dataset is loaded. Standalone fWAR/bWAR is not imported. Statcast is available via the external Baseball Savant link on applicable player profiles. No tracking data is imported. Player IDs are mapped through the <a href="https://github.com/chadwickbureau/register">Chadwick Register</a> (ODC-BY 1.0).</p><p>Blended WAR coverage: ${h(Object.keys(index.warCoverage?.matched ?? {}).length ? Object.values(index.warCoverage.matched).reduce((a,b)=>a+b,0)+' matched player-seasons across '+Object.keys(index.warCoverage.matched).length+' seasons' : 'not loaded')}. <a href="https://github.com/Neil-Paine-1/MLB-WAR-data-historical">Neil Paine JEFFBAGWELL</a> · <a href="/licenses/neil-paine-war.txt">MIT notice</a>. JB WAR is a schedule-scaled estimate and not standalone fWAR or bWAR.</p><p>Historical fielding counts come from Lahman; 2026 from Retrosheet. Fielding percentage and range factor describe recorded fielding opportunities, not defensive runs saved.</p></section>
    <section class="panel"><h2>Valuation models</h2>
      <p>Choose hitters or pitchers, a minimum playing time, an optional position and metric weights. The comparison pool is the selected season, role and position, with complete inputs. Ties get an average rank. Percentile = 100 × (average zero-based rank ÷ (pool size − 1)). A pool of one returns 50.</p>
      <p>Lower ERA, FIP, WHIP, pitcher walk and hit rates, and batter K% rank higher; higher pitcher K% ranks higher. Final score is the weighted mean of metric percentiles. Scores describe past production within that pool. Playing time, park and era can affect interpretation.</p>
    </section>
    <section class="panel"><h2>Financial assumptions</h2>
      <p>Cash budget room = user budget − user-entered base payroll. CBT uses its own payroll input and applies marginal surcharges, with 2022–26 thresholds and repeat-payor rates from <a href="https://www.mlb.com/glossary/transactions/competitive-balance-tax">MLB’s CBT glossary</a>. An MLB CBT liability can require contract, benefits and other adjustments.</p>
      <p>Market value = your projected WAR × your dollars per WAR. Surplus = market value − annual salary. Present surplus discounts each year after the first. Cost per WAR is shown only for positive WAR.</p>
    </section>
    <section class="panel"><h2>Roster and transaction rules</h2>
      <p>The <a href="https://www.mlb.com/glossary/transactions/26-man-roster">active roster</a>, <a href="https://www.mlb.com/glossary/transactions/40-man-roster">40-man roster</a>, injury lists, service and contract terms require date-specific records. Transaction drafts report missing facts. An invalid proposal has a known issue. An unable-to-validate proposal waits for supporting records.</p>
      <p>The lineup tool checks duplicate assignments and recorded positional appearances. A season’s appearance pool can include players who were on the team at different times.</p>
    </section>
    </div>`;
}
