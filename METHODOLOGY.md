# Analytical methodology

Regular-season counting statistics sum supported stints. Rate statistics are recomputed from underlying totals. A required blank component propagates to the result. A zero denominator produces an unavailable rate. Age in the table is season year minus birth year. Lahman PA is reconstructed from AB, BB, HBP, SH and SF. Retrosheet records PA directly. ERA uses 27 times earned runs per recorded out. WHIP uses three times walks plus hits per recorded out. FIP uses (13 HR + 3 (BB + HBP) − 2 K) divided by innings, plus the difference between the covered leagues’ aggregate ERA and unscaled FIP. The season constant applies to club splits and combined stints. FIP is unavailable when required season totals are missing.

The valuation lab ranks one season's eligible observations by metric. It applies a minimum PA or innings threshold, optional observed position and complete-case eligibility for weighted inputs. Ties get average ranks. A one-player pool returns 50. ERA, FIP, WHIP and batter strikeout rate are oriented so lower values score higher. The final score is a weighted mean of observed percentiles. The score can change with the input pool. Salary, park effects, projections and era adjustments are outside the score.

Cash budget room subtracts user-entered baseline payroll from the ownership budget. Historical salary subtotal sums documented club-player rows. CBT uses a separate user-entered assessment base, year and consecutive payor year. The calculator applies the published marginal rates. Contract value uses user-entered projected WAR and dollars per WAR. Discounting begins after the first year. For zero or negative WAR, cost per WAR is undefined.

[SABR release](https://sabr.org/lahman-database/) · [MLB CBT](https://www.mlb.com/glossary/transactions/competitive-balance-tax)

Contract guarantees and modeled cash AAV are available when all entered cash years are complete. Present surplus additionally requires explicit WAR, dollars per WAR and discount assumptions. A draft consequence is flagged only when the selected season is covered and estimated CBT payroll exceeds the second surcharge threshold.

Career and period comparison sums recorded counting totals and recomputes rates from their combined inputs. Period FIP weights the available season FIP values by recorded pitching outs. The selected role and the displayed recorded seasons define the sample. Comparisons have no park or era adjustment.
