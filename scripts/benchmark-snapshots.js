'use strict';
const assert = require('node:assert/strict');
const { AppController } = require('../src/app/controller');

async function main() {
    const controller = new AppController({ lock: async () => async () => {} });
    controller.store.load = async () => null;
    await controller.initialize({ autoStart: false });
    try {
        for (let i = 0; i < 100; i++) {
            await assert.rejects(controller.saveSettings({ ICOM_PASSWORD: 'bad' + i }), /IPv4/);
        }
        const batches = [];
        for (let i = 0; i < 6; i++) {
            const start = performance.now();
            for (let j = 0; j < 100; j++) controller.getState();
            if (i) batches.push(performance.now() - start);
        }
        console.log(JSON.stringify({ node: process.version, snapshotsPerBatch: 100, batches, medianMs: [...batches].sort((a, b) => a - b)[2] }));
    } finally { await controller.close(); }
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
