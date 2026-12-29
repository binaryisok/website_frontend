# Test depth · 2026-12-29

Run `npm test` with Node 22, Docker and Playwright Chromium installed.
CI runs this on pushes and pull requests, then runs `sh tests/container.sh`.

| Suite                                   | Tests |
| --------------------------------------- | ----: |
| Node unit and contract                  |    20 |
| Socket subset (transport, state, audio) |    10 |
| Playwright including Lighthouse         |    13 |
| New browser journeys within Playwright  |     4 |

The generated-client test regenerates accounts, study and socket declarations
in a temporary directory before the build. Changing the generated feedback
field from string to number produced the expected failure.

## Lighthouse

Local production build, Lighthouse 12 mobile simulation, one focused run per
route. The test clears the HTTP cache before each navigation, preserves signup
cookies and checks the final URL. Both limits apply independently to each page.
Scores and transfer sizes vary with host load and prefetching.

| Route      | Performance / 100 | Transferred bytes | Minimum score | Maximum bytes |
| ---------- | ----------------: | ----------------: | ------------: | ------------: |
| /dashboard |                96 |            422262 |            75 |        750000 |
| /tutor     |                91 |            412571 |            75 |        750000 |

## Journey scope

- Signup sends a typed question and checks the completed two-part tutor reply.
- A text script (up to 8000 bytes) goes through the pinned backend and PostgreSQL
  worker. Disposable downstream services supply deterministic feedback and
  Chromium PDF rendering. The test extracts the submission and annotation from
  the download. It does not measure live model quality or exercise scanned PDFs.
- The dashboard exposes the existing study desk. Practice scores one adapted
  [JEE Advanced 2024 Paper 1 maths question, Q2](https://jeeadv.ac.in/past_qps/2024_1_English.pdf)
  by number correct.
- A fresh browser opens the generated read-only result link. The URL encodes
  the selected option only. Results are editable by changing the URL and do
  not certify an attempt. The pinned API has no paper or share endpoints.
