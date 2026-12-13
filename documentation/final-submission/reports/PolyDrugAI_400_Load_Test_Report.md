# PolyDrug AI — 400-Case Real Load Test Report

- **Target:** `isolated_local_wsgi_server` (`concurrency=4`)
- **Total Executed Cases:** 400 | **Passed:** 400 | **Failed:** 0 | **Pass Rate:** 100.0%
- **Throughput:** `61.8 RPS` (6.473s wall time)
- **Latency (ms):** Avg `64.332` | Median `36.12` | P95 `175.416` | P99 `489.385` | Max `547.881`

| Workload Profile | Total | Passed | Failed | Avg (ms) |
|---|---:|---:|---:|---:|
| API Health Check | 40 | 40 | 0 | 31.689 |
| 7 ML Models Registry | 40 | 40 | 0 | 28.47 |
| Reference Datasets Catalog | 40 | 40 | 0 | 26.256 |
| Formulation Record Lookup | 40 | 40 | 0 | 31.165 |
| LightGBM Prediction (#107) | 40 | 40 | 0 | 52.707 |
| All 7 ML Models Rotation | 40 | 40 | 0 | 63.304 |
| Multi-Model Overlay Inference | 40 | 40 | 0 | 156.572 |
| Formulation Compare Batch | 40 | 40 | 0 | 192.832 |
| Access Tier & Quota Check | 40 | 40 | 0 | 25.119 |
| Security & Validation Under Load | 40 | 40 | 0 | 35.202 |
