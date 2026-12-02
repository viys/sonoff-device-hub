# B-local acceptance record

2026-12-02 | **Accepted by project owner**.

Reviewed branch: `poc/p0-b-local`; evidence baseline [51e6529](https://github.com/viys/sonoff-device-hub/tree/51e65294c625c760485f45ad679bfe852127cbac); implementation [1a0b419](https://github.com/viys/sonoff-device-hub/commit/1a0b419fc7158f45c9448ab350ca24f639a4cdc7). See [original implementation report](p0-b-local-report.md) and [contract](p0-b-development-contract.md).

The report records B01–B05 PASS on isolated HA Container 2026.11.0, with single config entry, admin panel, authenticated read-only get_status, build/package and lifecycle tests. Static review found no blocking code defect. Owner personally opened the application at loopback port 18123 and observed the sidebar panel, version 0.1.0 and readiness ready, then explicitly stated “我正式签收P0-B了”. The owner accepts B-local; no requirement to reopen it merely for UI polish.

Evidence distinction: original runtime logs, screenshots and two ZIPs remain local as recorded by the implementation report. Reviewer did not independently inspect those archives/logs or rerun HA. Owner acceptance is not independent certification of every runtime result. Retain evidence for regression and distribution review; do not fabricate logs or commit credentials. HA 2026.11.0 is a tested point, not minimum supported version. The 0.1.1 sample is a local upgrade fixture, not a public release.

## Decision and next gate

B-local closed as ACCEPTED (reported test status PASS). ADR-002 and ADR-003 are validated at the reported local PoC scope and accepted for continued use, not production compatibility. ADR-008 phase boundary accepted; B-market remains NOT RUN. B-market.1 readiness preparation is recommended next, but implementation needs explicit start authorization. B-market.2 requires separate publication approval and policy/brand clearance. C1 remains NOT STARTED; alternative C1-first requires explicit acceptance of unresolved distribution risk. No approval for public release, listing application, external maintainer message, executable downloads or production changes follows from this acceptance.
