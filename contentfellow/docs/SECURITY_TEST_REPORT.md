# Security test report

Done by the developer on 26 December 2026, on a test copy with made-up data. **This is not an independent test and proves no certification.**

## Results

| Check | Result |
| --- | --- |
| Automated access tests: private accounts, admin, other people's data | Passed |
| Login: lock, single-use codes, reset, sessions, required two-step for staff | Passed |
| Payment messages: false, old, repeated, wrong amount | Passed with the test provider |
| Uploads, website fetching, other-site requests, formulas, secrets in reports | Passed |
| Known vulnerabilities (`npm audit`) | 0 found |
| Secrets in files and Git history | 0 found |
| Code pattern scan (njsscan) | 12 warnings, all checked by hand and judged false: 9 variable names that look like secrets, 3 simple fixed patterns |
| Backup restore | Passed |
| Accessibility and script errors on 42 screens | None found |

The individual tests are in [TEST_REPORT.md](TEST_REPORT.md).

## Not done

- Independent penetration test
- Scanning a running staging site (for example OWASP ZAP): there is no staging site yet
- Tests against live Stripe, Google or AI
- Load or denial-of-service tests
- Cloudflare rules: written, never applied
- Building and scanning the Docker images

## Open findings

| Finding | Seriousness | Blocks launch? |
| --- | --- | --- |
| No independent penetration test | High | **Yes** |
| Cloudflare not applied, so the server has no outer shield | High | **Yes** |
| Privacy notice, terms and data protection assessment not reviewed by a lawyer | High | **Yes** |
| Backups are kept only on the server until you add another place | High | **Yes** |
| No virus scan of uploads | Medium | Yes, for real users |
| No passkeys. Staff use app codes | Medium | Recommended before growth |
| Edits to an approved profile are not checked again | Medium | No. Watch reports |
| Someone patient could learn whether an email has an account | Low | No |
| Web container can read the owner database login | Medium | Recommended: separate the settings files |

No critical finding is known. That means none was found, not that none exists.
