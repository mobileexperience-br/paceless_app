import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { initialMachine, reduceStrap, type StrapEvent, type StrapMachine } from './strapMachine.ts';
import { canReconnectManually, viewOf } from './strapView.ts';
import { reconnectDelayMs } from './reconnectDelay.ts';

function run(events: StrapEvent[], from: StrapMachine = initialMachine): StrapMachine {
  return events.reduce(reduceStrap, from);
}

describe('reduceStrap', () => {
  it('só fica conectada na primeira leitura, não no fim do connect', () => {
    const linked = run([{ type: 'start' }, { type: 'connecting' }, { type: 'linkUp' }]);
    assert.equal(linked.state, 'connecting');
    assert.equal(reduceStrap(linked, { type: 'reading', at: 1000 }).state, 'connected');
  });

  it('vira stale após 5 s sem leitura e volta na próxima leitura', () => {
    const connected = run([{ type: 'start' }, { type: 'reading', at: 1000 }]);
    assert.equal(reduceStrap(connected, { type: 'tick', now: 5999, inWorkout: false }).state, 'connected');
    const stale = reduceStrap(connected, { type: 'tick', now: 6000, inWorkout: false });
    assert.equal(stale.state, 'stale');
    assert.equal(reduceStrap(stale, { type: 'reading', at: 6500 }).state, 'connected');
  });

  it('contato perdido leva a stale', () => {
    const connected = run([{ type: 'start' }, { type: 'reading', at: 1000 }]);
    assert.equal(reduceStrap(connected, { type: 'contactLost' }).state, 'stale');
  });

  it('queda de link depois de conectada vira reconnecting e o link de volta não pisca para connecting', () => {
    const down = run([{ type: 'start' }, { type: 'reading', at: 1000 }, { type: 'linkDown', at: 2000 }]);
    assert.equal(down.state, 'reconnecting');
    assert.equal(down.linkDownAt, 2000);
    const again = run([{ type: 'linkDown', at: 3000 }, { type: 'connecting' }, { type: 'linkUp' }], down);
    assert.equal(again.state, 'reconnecting');
    assert.equal(again.linkDownAt, 2000);
    assert.equal(reduceStrap(again, { type: 'reading', at: 4000 }).state, 'connected');
  });

  it('queda antes da primeira leitura continua em connecting', () => {
    const down = run([{ type: 'start' }, { type: 'linkUp' }, { type: 'linkDown', at: 2000 }]);
    assert.equal(down.state, 'connecting');
  });

  it('desiste após 60 s fora do treino, nunca durante o treino', () => {
    const down = run([{ type: 'start' }, { type: 'reading', at: 0 }, { type: 'linkDown', at: 1000 }]);
    assert.equal(reduceStrap(down, { type: 'tick', now: 61000, inWorkout: true }).state, 'reconnecting');
    assert.equal(reduceStrap(down, { type: 'tick', now: 60999, inWorkout: false }).state, 'reconnecting');
    assert.equal(reduceStrap(down, { type: 'tick', now: 61000, inWorkout: false }).state, 'lost');
  });

  it('bluetooth desligado e stop', () => {
    const connected = run([{ type: 'start' }, { type: 'reading', at: 0 }]);
    assert.equal(reduceStrap(connected, { type: 'bluetoothOff' }).state, 'bluetoothOff');
    assert.equal(reduceStrap(connected, { type: 'stop' }).state, 'idle');
  });

  it('tick sem mudança devolve o mesmo objeto', () => {
    const connected = run([{ type: 'start' }, { type: 'reading', at: 0 }]);
    assert.equal(reduceStrap(connected, { type: 'tick', now: 100, inWorkout: false }), connected);
  });
});

describe('viewOf', () => {
  it('mantém conectada com último bpm esmaecido por 10 s após queda', () => {
    const down = run([{ type: 'start' }, { type: 'reading', at: 0 }, { type: 'linkDown', at: 1000 }]);
    assert.deepEqual(viewOf(true, down, 72, 5000), { view: 'connected', bpm: 72, dimmed: true });
    assert.deepEqual(viewOf(true, down, 72, 11000), { view: 'reconnecting', bpm: null, dimmed: false });
  });

  it('stale esconde o bpm após 15 s', () => {
    const stale = run([{ type: 'start' }, { type: 'reading', at: 0 }, { type: 'tick', now: 6000, inWorkout: false }]);
    assert.deepEqual(viewOf(true, stale, 70, 6000), { view: 'stale', bpm: 70, dimmed: true });
    assert.equal(viewOf(true, stale, 70, 15000).bpm, null);
  });

  it('sem sessão mostra pareada ou nenhuma', () => {
    assert.equal(viewOf(true, initialMachine, null, 0).view, 'paired');
    assert.equal(viewOf(false, initialMachine, null, 0).view, 'none');
  });

  it('botão de reconectar só aparece quando pareada e parada', () => {
    assert.equal(canReconnectManually('paired'), true);
    for (const view of ['connected', 'stale', 'connecting', 'reconnecting'] as const) {
      assert.equal(canReconnectManually(view), false);
    }
  });
});

describe('reconnectDelayMs', () => {
  it('segue 1, 2, 4, 8 e depois 15 s', () => {
    assert.deepEqual([0, 1, 2, 3, 4, 9].map(reconnectDelayMs), [1000, 2000, 4000, 8000, 15000, 15000]);
  });
});
