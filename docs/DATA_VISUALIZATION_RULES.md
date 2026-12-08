# Data visualisation rules

These rules are binding for every screen, chart, map layer, export and report. A screen that violates them is a defect, not a style choice.

## Status vocabulary

| Code | EN label | RU label | Meaning | Never show as |
| --- | --- | --- | --- | --- |
| `no_anomaly_detected` | No anomaly detected in valid observations | Аномалий не выявлено в доступных достоверных наблюдениях | Screening methods produced no flag for the stated period and valid data | "Safe", "OK", "Stable", green tick |
| `flagged_for_review` | Flagged for review | Требует проверки специалистом | At least one open flag | "Danger", "Failure risk", red alarm |
| `insufficient_data` | Insufficient data | Недостаточно данных | Not enough valid observations / no verified AOI | "No anomaly" |
| `processing_pending` | Processing pending | Ожидает обработки | New data acquired but not processed | Stale previous status without note |
| `data_outdated` | Data outdated | Данные устарели | Last acquisition older than threshold | Current status without age |
| `measurement_unavailable` | Measurement unavailable | Измерение недоступно | Required product missing or failed | Zero values |

Every status label is accompanied by its **period** ("2025-01-03 → 2025-06-14") and, for `no_anomaly_detected`, the count of valid observations. The full sentence form is used on detail pages: *"No anomaly flagged by statistical threshold v0.1 in 21 valid observations between 3 Jan and 14 Jun 2025. This is not a safety assessment."*

## Mandatory metadata per value or layer

| Element | Where shown |
| --- | --- |
| Unit | Axis, legend, inspect popup, table header |
| Timestamp / period (UTC) | Legend, chart subtitle, tile header |
| Freshness (age) | Status chips, overview, cached views |
| Quality (coverage, coherence, valid obs) | Right panel, legend footer, tooltip |
| Provenance (run, processor, model version) | Info button on layer, chart footer, exports |
| Reference (date and area for InSAR) | Legend and chart subtitle |
| Sign convention for LOS | Legend ("positive = toward satellite") |
| Synthetic marker | Banner, watermark, export footer |

## Colour maps

- Perceptually uniform, colour-vision-deficiency safe maps only (Crameri Scientific Colour Maps or equivalent). No rainbow/jet, no red–green.
- **Diverging** (displacement, velocity): *vik*; centred exactly on 0 with symmetric domain; the centre colour is light neutral. **Velocity change** uses *roma* to avoid confusion with velocity.
- **Sequential** (coherence, coverage, uncertainty, indices): *batlow*, *cividis*-like or single-hue ramps.
- **Categorical** (water mask, change classes, anomaly methods): fixed palette with shapes/patterns as second channel.
- Domain stretches are chosen from an allow-list (fixed physical ranges or symmetric p98) and printed in the legend. Auto-stretch that exaggerates noise is not allowed by default.
- The same layer kind uses the same colour map and domain across sites unless the user changes it; a changed domain is flagged "custom range".

## Missing data

- No-data and invalid (below-coherence, masked) pixels are **transparent with a diagonal hatch overlay**, never the colour of zero.
- Chart lines **break** at missing values; gaps are shaded lightly with a "no valid observation" tooltip. No interpolation unless the Engine provides an interpolated product, which is then labelled as such with a dashed line.
- Tables show "—" with a tooltip reason for null; never 0.
- Aggregates show the denominator: "median of 312 valid pixels (38 % of AOI)".

## Anomaly scores

- Labelled "anomaly score (method-relative)" / «оценка аномальности (относительная для метода)».
- Shown with method name, version and calibration flag rate. Not converted to percent, probability, "risk level" or traffic-light colour.
- Methods are compared at equal calibration flag rates; agreement is displayed as agreement, not as accuracy.
- Flags on the map are symbols (triangle = statistical, diamond = Isolation Forest, both = combined outline) in the flag colour; no heat-map of "risk".

## Charts

- Time axis UTC, ticks at acquisition dates on hover; acquisition markers at the bottom.
- Uncertainty band (±1σ) whenever σ is available; if not available, subtitle says "uncertainty not provided".
- Analysis windows (A/B) as shaded mark areas with labels.
- Y-axis for displacement starts at the reference (0 at reference date) and states it.
- Small multiples for site comparison share the y-scale by default.
- Every exported chart carries title, unit, period, data version, provenance ID and limitations line.

## Synthetic data

- Demo/synthetic datasets: `is_synthetic: true` in data; `DEMO DATA — synthetic, not measurements` banner in the shell; diagonal watermark "DEMO" on charts and map exports; export file names prefixed `DEMO_`.
- Synthetic values never attach to names or coordinates of real facilities.
- No synthetic accuracy, precision/recall, lead time or "detection rate" is displayed anywhere. Research results pages show only Engine-published results with protocol links, or "No results published yet".

## Freshness and caching

- Freshness is computed from `data_as_of` / `last_acquisition_at`, not from page load time.
- Cached or offline data shows "Showing data as of … (cached)".
- Thresholds (proposal): S1 products outdated after 36 days (3 missed 12-day cycles), S2 after 30 days of no usable scene, configurable per site.

## Language

Forbidden in UI, exports and marketing: safe / безопасен, stable / стабилен (as status), guaranteed, predicts failure, real-time / в реальном времени, AI detects all, risk-free. Allowed contexts (e.g. "Security settings") are on an explicit allow-list in the copy linter.
