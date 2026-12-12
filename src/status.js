'use strict';

function nativeClientCounts(server) {
    const counts = { active: 0, authenticated: 0, preAuth: 0, granted: 0, civReady: 0, audioReady: 0 };
    for (const client of server?.clients?.values() || []) {
        if (!client.active) continue;
        counts.active++;
        if (client.authenticated) counts.authenticated++; else counts.preAuth++;
        if (client.granted) counts.granted++;
        if (client.serialOpen && client.streams?.civ?.ready) counts.civReady++;
        if (client.rxEnable && client.streams?.audio?.ready) counts.audioReady++;
    }
    return counts;
}

function statusSnapshot(service) {
    return {
        type: 'status',
        nativeClients: nativeClientCounts(service.server),
        admission: { preAuthExpired: service.server?.stats?.preAuthExpired || 0,
            preAuthEvictions: service.server?.stats?.preAuthEvictions || 0, resourceRejects: service.server?.stats?.resourceRejects || 0 },
        connectedUpstreamSessions: service.session.connected ? 1 : 0,
        metrics: service.broker.metricsSnapshot?.() || null,
        telemetry: service.broker.telemetrySnapshot?.() || null,
        radio: { state: service.session.state, connected: Boolean(service.session.connected) },
        broker: {
            ready: Boolean(service.broker.ready), queueDepth: service.broker.queue.length,
            pending: Boolean(service.broker.pending), txOwned: Boolean(service.broker.owner),
        },
        cache: service.broker.cacheSnapshot(),
    };
}

const CACHE_COUNTS = ['requests', 'hits', 'misses', 'coalesced', 'invalidations'];
function sumObjects(a = {}, b = {}, gauges = []) {
    a ??= {}; b ??= {};
    const out = { ...a, ...b };
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
        if (gauges.includes(key)) { out[key] = b[key] || 0; continue; }
        if (typeof (a[key] ?? b[key]) === 'number') out[key] = (a[key] || 0) + (b[key] || 0);
        else if (a[key] && b[key] && typeof a[key] === 'object' && !Array.isArray(a[key])) out[key] = sumObjects(a[key], b[key]);
    }
    return out;
}
function combineCache(a, b) {
    const out = { ...(b || a || { enabled: true, entries: 0, ttlMs: {} }) };
    for (const key of CACHE_COUNTS) out[key] = (a?.[key] || 0) + (b?.[key] || 0);
    out.byQuery = sumObjects(a?.byQuery, b?.byQuery);
    if (!b) out.entries = 0;
    return out;
}
function combineMetrics(a, b) {
    if (!a && !b) return null;
    const out = { ...(b || a) };
    for (const key of ['elapsedMs', 'physicalTotal', 'physicalSendErrors', 'radioTimeouts', 'oneWayDispatches', 'responses', 'evictions', 'suppressedQueuedReads']) out[key] = (a?.[key] || 0) + (b?.[key] || 0);
    for (const key of ['physical', 'reasons', 'invalidationEntries', 'cacheHits', 'byQuery']) out[key] = sumObjects(a?.[key], b?.[key]);
    out.transport = Object.fromEntries([...new Set([...Object.keys(a?.transport || {}), ...Object.keys(b?.transport || {})])]
        .map((role) => [role, sumObjects(a?.transport?.[role], b?.transport?.[role], ['outstandingBytes', 'outstandingSends'])]));
    for (const key of ['logical', 'eligible']) out[key] = sumObjects(a?.[key], b?.[key], ['active', 'queued', 'inFlight']);
    out.timings = {};
    for (const name of new Set([...Object.keys(a?.timings || {}), ...Object.keys(b?.timings || {})])) {
        const x = a?.timings?.[name], y = b?.timings?.[name];
        out.timings[name] = { ...(y || x), count: (x?.count || 0) + (y?.count || 0), sumMs: (x?.sumMs || 0) + (y?.sumMs || 0),
            maxMs: Math.max(x?.maxMs || 0, y?.maxMs || 0), atLeast350Ms: (x?.atLeast350Ms || 0) + (y?.atLeast350Ms || 0),
            buckets: (y?.buckets || x.buckets).map((_, i) => (x?.buckets?.[i] || 0) + (y?.buckets?.[i] || 0)) };
    }
    return out;
}

function combineTelemetry(previous, current) {
    if (!previous) return current || null;
    const prior = new Map(previous.querySettings.map((row) => [row.key, row]));
    const out = { ...(current || previous), invalidations: previous.invalidations + (current?.invalidations || 0) };
    if (!current) out.enabled = false;
    out.querySettings = out.querySettings.map((row) => {
        const updated = { ...row };
        if (!current) Object.assign(updated, { polling: false, sharing: false, fresh: false, sampleAgeMs: null, inFlightOrQueued: false });
        else for (const key of ['rfPolls', 'localAnswers', 'zeroReplies', 'fallbacks', 'samples', 'backpressureSkips']) {
            updated[key] = (prior.get(row.key)?.[key] || 0) + (row[key] || 0);
        }
        return updated;
    });
    return out;
}

// Retired counters span connections. Gauges always describe the live service.
function accumulatedStatus(totals, service) {
    const raw = service ? statusSnapshot(service) : {
        radio: { state: 'stopped', connected: false }, broker: { ready: false, queueDepth: 0, pending: false, txOwned: false },
        nativeClients: { active: 0, authenticated: 0, preAuth: 0, granted: 0, civReady: 0, audioReady: 0 }, connectedUpstreamSessions: 0,
        admission: { preAuthExpired: 0, preAuthEvictions: 0, resourceRejects: 0 }, cache: null, metrics: null,
    };
    raw.cache = combineCache(totals.cache, raw.cache);
    raw.metrics = combineMetrics(totals.metrics, raw.metrics);
    raw.admission = sumObjects(totals.admission, raw.admission);
    raw.telemetry = combineTelemetry(totals.telemetry, raw.telemetry);
    return raw;
}
module.exports = { statusSnapshot, accumulatedStatus };
