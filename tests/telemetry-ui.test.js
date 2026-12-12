'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../desktop/renderer.js'), 'utf8');
const begin = source.indexOf('function renderTelemetry('), end = source.indexOf('function renderTtls(', begin);
const render = source.slice(begin, end);
class Element {
    constructor(tag, value = '') { this.tag = tag; this.textContent = String(value); this.children = []; }
    append(...children) { this.children.push(...children); }
    replaceChildren(...children) { this.children = children; }
    get content() { return this.textContent + this.children.map((child) => child.content).join(' '); }
}
function draw(input, rxTx = 'RX', running = true) {
    const nodes = new Map();
    const node = (id) => { if (!nodes.has(id)) nodes.set(id, new Element('div')); return nodes.get(id); };
    const number = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;
    vm.runInNewContext(render + '\nrenderTelemetry(input);', { input, state: { running, dashboard: { rxTx } },
        byId: node, text: (id, value) => { node(id).textContent = value; },
        element: (tag, value) => new Element(tag, value), number,
        count: (value) => String(Math.max(0, number(value))), milliseconds: (value) => Number.isFinite(value) ? `${value} ms` : '—' });
    return { node, rows: node('telemetry-rows').children.map((row) => row.content) };
}
const row = (key, properties = {}) => ({ key, intervalMs: key === '1507' ? 500 : 100,
    maxAgeMs: key === '1507' ? 1000 : 300, txOnly: ['1511', '1512', '1513'].includes(key),
    polling: true, sharing: true, fresh: true, sampleAgeMs: 25, rfPolls: 0, localAnswers: 0,
    zeroReplies: 0, fallbacks: 0, backpressureSkips: 0, ...properties });

test('telemetry UI distinguishes scheduled radio cost, local answers, freshness and RX zeros', () => {
    const result = draw({ requested: true, enabled: true, querySettings: [
        row('1c00', { rfPolls: 10, localAnswers: 8 }), row('1502', { rfPolls: 10, localAnswers: 9 }),
        row('1507', { rfPolls: 2, localAnswers: 1, fallbacks: 2 }),
        row('1511', { polling: false, fresh: false, sampleAgeMs: null, localAnswers: 2, zeroReplies: 2 }),
    ] });
    assert.equal(result.node('telemetry-polls').textContent, '22');
    assert.equal(result.node('telemetry-answers').textContent, '20');
    assert.equal(result.node('telemetry-fallbacks').textContent, '2');
    assert.match(result.rows[2], /500 ms.*1000 ms/);
    assert.match(result.rows[3], /RX: zero replies/); assert.match(result.rows[3], /RX state 25 ms/);
});

test('telemetry UI refuses to describe stale RX proof as fresh zero replies', () => {
    const result = draw({ requested: true, enabled: true, querySettings: [
        row('1c00', { fresh: false, sampleAgeMs: 750 }), row('1511', { polling: false, fresh: false, sampleAgeMs: null }),
    ] });
    assert.match(result.rows[0], /750 ms \(stale\)/); assert.match(result.rows[0], /Polling · stale sample/);
    assert.doesNotMatch(result.rows.join(' '), /RX: zero replies/);
    assert.match(result.rows[1], /Waiting for TX state/);
});

test('telemetry UI marks absent and global-disabled status without inventing sampling activity', () => {
    const absent = draw(null); assert.equal(absent.node('telemetry-status').textContent, 'Unavailable');
    assert.equal(absent.node('telemetry-polls').textContent, '—');
    const paused = draw({ requested: true, enabled: false, querySettings: [row('1502', { sharing: false, polling: false })] });
    assert.equal(paused.node('telemetry-status').textContent, 'Paused — cache disabled');
    assert.match(paused.rows[0], /Not shared.*Paused/);
    assert.doesNotMatch(fs.readFileSync(path.join(__dirname, '../desktop/index.html'), 'utf8'), /Radio queries avoided|Cache savings|Less work for your radio/);
});

test('graph peak reports measured values independent of axis scaling', () => {
    const historyCode = source.slice(source.indexOf('function renderHistory('), source.indexOf('function renderEvents('));
    for (const rate of [null, 0, 0.3, 10]) {
        let caption;
        vm.runInNewContext(historyCode + '\nrenderHistory(history);', {
            history: rate === null ? [] : [{ requestsPerSecond: 0, radioPerSecond: rate }, { requestsPerSecond: rate / 2, radioPerSecond: 0 }],
            byId: () => ({ setAttribute() {} }), text: (_, value) => { caption = value; }, number: Number, decimal: String,
        });
        assert.ok(caption.startsWith(rate === null ? 'The graph will begin' : 'Peak ' + rate + ' / s'));
    }
});

test('stopped telemetry shows retained counts without claiming continued polling', () => {
    const result = draw({ requested: true, enabled: false, querySettings: [row('1502', { rfPolls: 9 })] }, 'Unavailable', false);
    assert.equal(result.node('telemetry-status').content, 'Stopped');
    assert.equal(result.node('telemetry-polls').content, '9');
    assert.doesNotMatch(result.node('telemetry-description').content, /continues|disabled/);
});

test('finishing an earlier connection cannot unlock a later settings save', async () => {
    const start = Promise.withResolvers(), secondSave = Promise.withResolvers(), connecting = Promise.withResolvers();
    const form = {};
    let saves = 0;
    const context = {
        busy: false, initialized: true, fields: [], state: {}, settings: {}, byId: () => form,
        render() {}, renderControls() {}, renderFields() {}, message() {}, text() {},
        request: async (name) => { if (name === 'save' && ++saves === 2) await secondSave.promise; },
        action: async () => { connecting.resolve(); await start.promise; },
    };
    vm.runInNewContext(source.slice(source.indexOf('async function save('), source.indexOf("byId('settings-form').addEventListener")), context);
    const first = context.save(true);
    await connecting.promise;
    const second = context.save();
    start.resolve(); await first;
    assert.equal(form.inert, true);
    assert.equal(context.busy, true);
    secondSave.resolve(); await second;
    assert.equal(form.inert, false);
});
