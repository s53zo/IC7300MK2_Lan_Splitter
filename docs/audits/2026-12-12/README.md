# Engineering review of v0.8.1

## Executive summary and release notes

This unreleased branch preserves one shared native radio session, the three UDP
channels, CLI options, settings version, authenticated web routes and existing
interface layout. The most consequential change prevents malformed radio data
from confirming that transmission stopped. Rejected stop requests now enter
reserved cleanup, and signal congestion cannot accumulate unlimited submissions.
Returning users see loaded settings before connection. Failed password attempts
no longer modify later forms. Cumulative telemetry now follows the session
across reconnects, and npm packages include the browser interface.

The [findings and implementation register](findings.md) tracks 26 items.
Independent follow-up reviews found no outstanding P0 or P1 in their reviewed
paths. Moderate packaging dependency debt and a baseline test flake remain.
Verification used simulated radios. Native macOS Keychain approval, physical
radio operation and other operating systems remain unverified in this run.

## Scope and baseline

At a705479 the 165 tracked files include 25 under src, seven desktop files, 19 scripts, 38 test/fixture files, 49 documentation and evidence files, 14 historical plans, two workflows, icons, manifests and licenses. Historical probes and hardware observations describe their recorded revisions. They do not prove current behavior.

* The CommonJS CLI parses environment options for headless mode or delegates to the TUI or Linux HTTPS manager. Electron owns a sandboxed renderer, preload bridge and encrypted credential adapter. The browser uses that renderer through a session and CSRF bridge. The TUI renders controller snapshots directly.
* AppController serializes lifecycle operations and settings saves separately. A version 1 profile, credential adapter, protected backup and generation journal recover interrupted saves. Statistics and client history are in memory. Diagnostic JSON projects controller state, with a separate desktop export projection. No external reporting API, contest log importer, scoring engine, Rust service, worker, permalink or browser database exists.
* Splitter composes NativeServer, Broker and IcomSession. Three UDP channels carry control, CI-V and PCM. One physical session serves independent downstream identities. Broker owns command serialization, transmission leases, startup and cleanup. Read cache eligibility, shared telemetry samples, counters and timing histograms have different freshness and reset rules. See [protocol invariants](../../architecture.md).
* External boundaries include native clients, radio, local password imports, OS credential storage, OpenSSL, browser HTTPS and filesystem exports. npm dependencies are development tools. Release scripts build archives and single executables. Historical exceptions include mode-dependent keyer cleanup, dual grant formats, delayed acknowledgments and browser history restoration. Preserve them.
* Six parallel reviews paired architecture with maintainability, security with storage, JS with accessibility, performance with calculations, backend with concurrency, and QA with dependencies. Validate reports with focused fixtures before accepting fixes.

On macOS x64 with Node 24.24.0, lint and syntax checks passed. The baseline had 353/354 passing. The successful shutdown fixture exited before readiness once and passed all three cases in isolation. The initial test omitted stderr. Loopback with 32 clients over 2 seconds plus drain had one upstream session, 5952/5952 audio and 576/576 scope frames, 546 ms CPU and 74.8 MiB RSS. An exploratory snapshot probe measured 185.34 ms per 100 snapshots. The paired comparison below uses an initialized controller on both revisions.

## Proposed architecture and implementation order

1. Keep radio ownership in Broker. Validate safety replies before committing state, recover rejected stops, isolate media generations and bound transport submissions.
2. Keep profile commit authority in SettingsStore. Coordinate controller initialization with desktop startup, scope sensitive values, and separate status calculation from CLI presentation.
3. Preserve the existing interfaces. Recover failed form initialization, protect edits and display actual measurements. Verify npm assets and repeatable browser checks.
4. Repeat regression, package and performance tests, then obtain independent review. No protocol, persistent schema, deployment or framework migration is planned.

## Resulting design and implementation progress

[Architecture](../../architecture.md) covers state ownership, failure rules and
recovery. The branch is `engineering/reliability-review`. The commits below are
local. No deployment, release publication or tag change was made.

| Commit | Verified change |
|---|---|
| cb1532d | Baseline, inventory, proposed boundaries and initial measurement |
| c531b19 | Exact safety results and retry of rejected owner stops |
| 212161d | Bounded signal submissions and retired media request identities |
| 51c03ab | Commit-aware settings recovery and bounded credential import |
| d19985d | Profile readiness, bounded redaction, session revalidation and reproducible snapshot benchmark |
| 3485ccd | Shared status module, service retirement and cumulative telemetry |
| 6e39e67 | Recoverable UI, edit guards, chart accuracy and accessibility |
| bbc7e1d | Browser package assets, CI checks, isolated smoke evidence and dependency refresh |
| 71ee1da | Synchronous teardown, normalized broadcast replies and separate release history |
| 5515746 | Persistent cleanup errors, stopped indicators, overlapping saves and reloaded renderer checks |
| c333c7b | Explicit mock Keychain evidence and per-run screenshot lists |

## Measurements

These paired runs on Intel macOS used Node 24.24.0, a705479 and 5515746.
Subsequent code changes affected smoke tooling only. All radio traffic stayed on
loopback. Each fanout run opened one upstream association. Durations include
200 ms of drain. Counts are delivered over expected and were identical on the two revisions.

| Workload | Audio | Scope | CPU ms before → after | RSS MiB before → after | Audio Mbit/s before → after |
|---|---|---|---|---|---|
| 32 clients, 2 s | 6208/6208 | 608/608 | 682 → 670 | 75.3 → 76.5 | 21.651 → 21.664 |
| 128 clients, 5 s | 62464/62464 | 6144/6144 | 3338 → 3078 | 226.4 → 239.0 | 92.257 → 92.202 |

CPU fell and end-of-run RSS rose by 12.6 MiB in the larger pair. Single runs
cannot distinguish scheduling, garbage collection and fixture costs. There is
no demonstrated general throughput improvement or leak. The signal-bound
tests hold callbacks intentionally and verify both byte and packet ceilings.

The targeted optimization removes the historical list of rejected credentials
from snapshot generation. The median time for 100 idle snapshots after 100
rejected edits fell from **148.08 to 3.04 ms**. Batches in ms were
153.93, 151.03, 148.08, 146.11, 144.11 versus 3.04, 2.99, 2.62, 3.32, 3.21
after a discarded warm-up. An independent run measured 157.29 versus 3.24 ms.
These numbers apply only to the repeated-failure workload.

Run `npm run test:capacity -- 32 2000`, `npm run test:capacity -- 128 5000`
and `npm run test:snapshots`. For the earlier revision, extract its src,
scripts/benchmark.js and tests/fixtures with git archive into an empty
directory. Copy the final scripts/benchmark-snapshots.js into that scripts
directory and invoke both benchmarks directly with the same Node executable.

## Verification and coverage

[Recorded results](results.json) include benchmark outputs, test totals,
coverage by loaded module and smoke results without local output paths.
The final smoke harness change (99cc83d) removed a pre-existing browser result
before the next run. The file was absent during the run and recreated on
success. The browser and installed tests reported 14 and 15 current screenshots
respectively.

A clean local clone used `npm ci` with a temporary npm cache because the
default cache had a permissions error. The original workspace install was
left untouched. Use a fresh install to get the locked tool versions.

| Gate | Result and scope |
|---|---|
| Static and automated | Lint, syntax checks and npm package manifest passed. On c333c7b, 378 tests passed on each of Node 22.24.0, 24.24.0 and 26.13.0 with no skips. Node 24 used coverage instrumentation. |
| Instrumentation | Node 24 measured 89.82% lines, 89.41% branches and 88.03% functions among loaded src and desktop files. Broker line coverage was 98.62%, audio.js 43.01% and desktop/main.js 24.68%. Renderer, preload and browser script execution in separate processes or VM fixtures is outside that percentage. |
| Calculation oracles | cleanup-reservation tests assert that invalid state leaves the timer unchanged. telemetry tests assert 22 RX reads/s and 52 TX reads/s. app-controller adds 5 + 1 polls and 500 + 100 ms. statistics-reset checks active work across reset. telemetry-ui checks zero and fractional peaks. tests/fixtures/icom-radio.js supplies independent packet expectations including frequency, mode, PCM and scope. No contest-log calculations exist here. |
| Storage and compatibility | Process interruption tests cover first save, legacy v1, generation profiles and interrupted rollback with file and encrypted adapters. Persistent cleanup failures, rejected credentials, legacy environment import, saved versus active values, logout during upload and token rotation have dedicated regressions. |
| npm and standalone | A real extracted npm archive loaded all browser assets. Node 26.13.0 built the standalone macOS x64 archive at 5515746. release-smoke, tui-smoke.py and tui-native-smoke passed on the extracted executable, including five PTY views, two clients, exact PCM and scope, and synthetic TX cancellation and release. |
| Browser | Electron 45.7.0 HTTPS smoke passed with 90 settings, a forced initial field failure, sign-in, save, reconnect, download, narrow layout and sign-out. Chrome 159 rejected back/forward caching under production no-store headers. A test-only relaxation verified same-heap restoration, session revalidation, polling and expired-session redirect. |
| Desktop | The unsigned macOS x64 DMG built and mounted. The copied app passed `codesign --verify --deep --strict`. A first installed run timed out during save while SecurityAgent was active. The installed c333c7b run using Chromium's mock Keychain passed, including adapter encryption, reloaded fields, two clients and automatic reconnect. This does not verify macOS login Keychain access. The release workflow retains native credential testing. |
| Native client | The unchanged sibling wfweb binary passed the standard synthetic probe with 145 forwarded replies, 300 audio and 60 scope packets over 6.231 s of stable polling. Cold launch timed out on both baseline and branch, with a sample in dyld before initialization. A longer launch succeeded, then the unchanged standard command passed. No audible playback, RF or rendering claims follow. |
| Independent verification | Three fresh reviewers challenged radio/transport, profile/UI and calculation/package changes. They found R20–R24 and the release-history eviction edge in R03. After fixes their focused reruns passed 97, 135 and 23 tests respectively. The suites overlap. The calculation reviewer also checked five reordered telemetry sessions. The final smoke-evidence change was exercised with both packaged and browser runs. |

Reproduce from a clean checkout with the commands below. The package builds
require the matching native tools and Electron installation. Use Node 26.13.0
for the standalone build. Use the extracted executable printed by the build
where the scripts require an executable path.

```sh
npm ci
npm run lint
npm run check
npm test
node --test --experimental-test-coverage --test-coverage-include='src/**/*.js' --test-coverage-include='desktop/**/*.js' tests/*.test.js
npm run test:package
npm audit --omit=dev
npm audit --audit-level=high
npm run desktop:install
node scripts/web-ui-smoke.js
node scripts/browser-bfcache-smoke.js
npm run desktop:build
npm run desktop:smoke -- --mock-keychain
npm run release:build
node scripts/release-smoke.js --executable "$EXE_PATH"
python3 scripts/tui-smoke.py --executable "$EXE_PATH"
node scripts/tui-native-smoke.js --executable "$EXE_PATH"
node scripts/wfweb-smoke.js --run --binary ../wfweb/wfweb
```

The mock option is for local macOS checks. Omit it for native Keychain
verification. Keep real credentials out of fixtures and use only simulated
radios. The hardware scripts are separate opt-in operator workflows.

## Technology decisions

| Problem and option | Decision and benefit | Cost, compatibility, migration risk and maintenance |
|---|---|---|
| Asynchronous I/O, command ordering and CPU load | Retain native Node UDP, bounded maps and one broker. [Node worker guidance](https://nodejs.org/api/worker_threads.html) favors CPU-heavy work. No benchmark justifies Web Workers, worker_threads or a Rust proxy here. | Low cost to keep existing APIs. Separate executors would add message copying, lifecycle coordination and a second deployment toolchain. Revisit only with measured sustained CPU pressure. |
| CLI dependencies and module boundaries | Extract status projection in CommonJS. Keep the existing static linker and [single executable build](https://nodejs.org/api/single-executable-applications.html). | Small localized change preserves the CLI export. An ES module conversion would require loader, SEA and Electron retesting for no demonstrated runtime gain. Maintain one module convention. |
| Static contracts | Retain ESLint and [Node test runner](https://nodejs.org/api/test.html). Evaluate [checkJs](https://www.typescriptlang.org/tsconfig/checkJs.html) first for profile and snapshot shapes if further contract drift occurs. | A small JSDoc pilot has no runtime effect. A full TypeScript build adds declarations, compiler upgrades and packaging changes. Current assertions already enforce the important runtime boundaries. |
| Forms and credential storage | Use native [inert](https://developer.mozilla.org/en-US/docs/Web/API/HTMLElement/inert), focus and descriptions. Preserve sandboxing, [context isolation](https://www.electronjs.org/docs/latest/tutorial/security) and [safeStorage](https://www.electronjs.org/docs/latest/api/safe-storage). Keep session state server-side. | Small change for current Chromium. Older browsers without inert need compatibility testing. Browser databases add migration, stale state and credential exposure costs. Existing storage suffices. |
| Build advisories and missing files | Electron 45.7.0, minimatch 11.0.12, cross-spawn 7.1.2 and tar 8.1.7 keep the existing builder. Check [npm pack](https://docs.npmjs.com/cli/v11/commands/npm-pack) contents explicitly. | Medium cost. tar crosses a major version and needs platform packaging checks. The old lock could not fix its advisories. Maintain the overrides until upstream constraints catch up. Use Node 22.13+ on the 22 line or Node 24 for development. Keep the Node 22 runtime floor. |

The initial audit reported one critical, two high and ten moderate package
findings. The revised lock reports zero runtime advisories and ten moderate
development findings from the [glob advisory](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g).
A forced downgrade of electron-builder would change packaging behavior.
Recheck the dependency tree as upstream releases change. No new runtime
dependency was introduced.

## Remaining risks and roadmap

1. Before distribution, run native Keychain and Windows DPAPI tests and the
   Windows, Linux x64/ARM64 and Apple Silicon packaging matrix. Confirm real
   radio behavior separately with operator supervision. Existing historical
   hardware evidence covers older commits. No hosted CI or publishing was run.
2. Repeat fanout and long-duration memory tests with consistent host load.
   Extend audio capture/playback coverage and collect startup stderr if the
   shutdown test flakes again. Investigate cold native-client startup before
   increasing timeouts. Repeat browser tests outside Chromium.
3. Track the builder advisory, remove overrides once compatible upstream fixes
   are available and keep the npm contents gate. Review the bounded duplicate
   horizon, large Broker class and overlapping desktop/controller diagnostics
   as future maintenance work. Preserve the existing query allowlist, service
   ownership, profile format and fail-closed safety checks.
