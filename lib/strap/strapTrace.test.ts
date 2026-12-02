import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { hashDeviceId, setStrapTraceSink, traceRawPacket, traceStrap, type TraceAttrs } from './strapTrace.ts';
import { addToWindow, carryWindow, emptyWindow, windowSummary } from './readingWindow.ts';

describe('hashDeviceId', () => {
  it('é estável, ignora caixa e não expõe o id', () => {
    const mac = 'AA:BB:CC:DD:EE:FF';
    assert.equal(hashDeviceId(mac), hashDeviceId(mac.toLowerCase()));
    assert.match(hashDeviceId(mac), /^[0-9a-f]{8}$/);
    assert.ok(!hashDeviceId(mac).includes('aa'));
    assert.notEqual(hashDeviceId(mac), hashDeviceId('AA:BB:CC:DD:EE:FE'));
  });
});

describe('traceStrap', () => {
  it('é no-op sem sink e não propaga erro do sink', () => {
    traceStrap('ble.state');
    const seen: [string, TraceAttrs][] = [];
    setStrapTraceSink((event, attrs) => { seen.push([event, attrs]); });
    traceStrap('ble.state', { from: 'idle', to: 'searching' });
    setStrapTraceSink(() => { throw new Error('boom'); });
    assert.doesNotThrow(() => { traceStrap('x'); });
    setStrapTraceSink(null);
    assert.deepEqual(seen, [['ble.state', { from: 'idle', to: 'searching' }]]);
  });
});

describe('traceRawPacket', () => {
  it('só emite em modo full: 30 primeiros e depois 1 a cada 10', () => {
    const seen: string[] = [];
    setStrapTraceSink((event) => { seen.push(event); });
    traceRawPacket('AEg=');
    assert.equal(seen.length, 0);
    setStrapTraceSink((event) => { seen.push(event); }, 'full');
    for (let index = 0; index < 50; index += 1) traceRawPacket('AEg=');
    setStrapTraceSink(null);
    assert.equal(seen.length, 32);
    assert.ok(seen.every((event) => event === 'ble.reading.raw'));
  });
});

describe('readingWindow', () => {
  it('agrega leituras em resumo sem valores crus', () => {
    let window = emptyWindow;
    window = addToWindow(window, { bpm: 74, contact: 'detected', rrCount: 1, at: 0 });
    window = addToWindow(window, { bpm: 70, contact: 'detected', rrCount: 2, at: 1000 });
    window = addToWindow(window, { bpm: 72, contact: 'lost', rrCount: 0, at: 4000 });
    assert.deepEqual(windowSummary(window), {
      count: 3, min: 70, max: 74, last: 72, gaps_ms: 3000, contact_lost: 1, rr_count: 3,
    });
  });

  it('carryWindow zera contagem mas mede o gap a partir da última leitura', () => {
    const first = addToWindow(emptyWindow, { bpm: 70, contact: 'detected', rrCount: 0, at: 1000 });
    const next = addToWindow(carryWindow(first), { bpm: 71, contact: 'detected', rrCount: 0, at: 9000 });
    assert.equal(next.count, 1);
    assert.equal(next.maxGapMs, 8000);
  });
});
