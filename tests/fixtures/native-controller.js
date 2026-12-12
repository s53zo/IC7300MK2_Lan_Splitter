'use strict';

const { AppController } = require('../../src/app/controller');
const { Splitter } = require('../../src/splitter');

// The listener must own its ephemeral ports from allocation through teardown.
// Probing free ports and releasing them before Start races parallel CI workers.
function nativeController(directory) {
    return new AppController({ directory, createSplitter: (options) => new Splitter({
        ...options,
        server: { ...options.server, controlPort: 0, civPort: 0, audioPort: 0 },
    }) });
}

async function configureLoopback(controller, radio) {
    await controller.initialize();
    const upstream = radio.config();
    // Public settings require three nonzero ports distinct from the radio.
    // The test factory above lets the OS allocate actual listeners on each Start.
    const used = [upstream.controlPort, upstream.civPort, upstream.audioPort];
    const ports = [50001, 50002, 50003, 50004, 50005, 50006].filter((port) => !used.includes(port));
    await controller.saveSettings({
        ICOM_RADIO_HOST: '127.0.0.1', ICOM_BIND_ADDRESS: '127.0.0.1',
        ICOM_USERNAME: 'beer', ICOM_PASSWORD: 'testpass',
        ICOM_RADIO_CONTROL_PORT: upstream.controlPort, ICOM_RADIO_CIV_PORT: upstream.civPort, ICOM_RADIO_AUDIO_PORT: upstream.audioPort,
        ICOM_LISTEN_CONTROL_PORT: ports[0], ICOM_LISTEN_CIV_PORT: ports[1], ICOM_LISTEN_AUDIO_PORT: ports[2],
    });
}
module.exports = { nativeController, configureLoopback };
