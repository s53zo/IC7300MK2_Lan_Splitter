# Engineering review of v0.8.1

## Scope and baseline

At a705479 the 165 tracked files include 25 under src, seven desktop files, 19 scripts, 38 test/fixture files, 49 documentation and evidence files, 14 historical plans, two workflows, icons, manifests and licenses. Historical probes and hardware observations describe their recorded revisions. They do not prove current behavior.

* The CommonJS CLI parses environment options for headless mode or delegates to the TUI or Linux HTTPS manager. Electron owns a sandboxed renderer, preload bridge and encrypted credential adapter. The browser uses that renderer through a session and CSRF bridge. The TUI renders controller snapshots directly.
* AppController serializes lifecycle operations and settings saves separately. A version 1 profile, credential adapter, protected backup and generation journal recover interrupted saves. Statistics and client history are in memory. Diagnostic JSON projects controller state, with a separate desktop export projection. No external reporting API, contest log importer, scoring engine, Rust service, worker, permalink or browser database exists.
* Splitter composes NativeServer, Broker and IcomSession. Three UDP channels carry control, CI-V and PCM. One physical session serves independent downstream identities. Broker owns command serialization, transmission leases, startup and cleanup. Read cache eligibility, shared telemetry samples, counters and timing histograms have different freshness and reset rules. See [protocol invariants](../../architecture.md).
* External boundaries include native clients, radio, local password imports, OS credential storage, OpenSSL, browser HTTPS and filesystem exports. npm dependencies are development tools. Release scripts build archives and single executables. Historical exceptions include mode-dependent keyer cleanup, dual grant formats, delayed acknowledgments and browser history restoration. Preserve them.
* Six parallel reviews paired architecture with maintainability, security with storage, JS with accessibility, performance with calculations, backend with concurrency, and QA with dependencies. Validate reports with focused fixtures before accepting fixes.

On macOS x64 with Node 24.24.0, lint and syntax checks passed. The baseline had 353/354 passing. The successful shutdown fixture exited before readiness once and passed all three cases on isolation. The initial test omitted stderr. Loopback with 32 clients over 2 seconds plus drain had one upstream session, 5952/5952 audio and 576/576 scope frames, 546 ms CPU and 74.8 MiB RSS. The median of five warm batches of 100 idle snapshots after 100 rejected passwords was 185.34 ms.

## Proposed architecture and implementation order

1. Keep radio ownership in Broker. Validate safety replies before committing state, recover rejected stops, isolate media generations and bound transport submissions.
2. Keep profile commit authority in SettingsStore. Coordinate controller initialization with desktop startup, scope sensitive values, and separate status calculation from CLI presentation.
3. Preserve the existing interfaces. Recover failed form initialization, protect edits and display actual measurements. Verify npm assets and repeatable browser checks.
4. Repeat regression, package and performance tests, then obtain independent review. No protocol, persistent schema, deployment or framework migration is planned.
