import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { filterShowsDistance, formatDuration, summarizeWeek } from './activityStats.ts';
import type { Activity } from './activities.ts';

describe('formatDuration', () => {
  it('mostra menos de 1 min para duracoes muito curtas', () => {
    assert.equal(formatDuration(0), '0 min');
    assert.equal(formatDuration(10), '<1 min');
  });

  it('arredonda o minuto do mesmo jeito em qualquer lugar: 171 s vira 3 min', () => {
    assert.equal(formatDuration(171), '3 min');
  });

  it('arredonda para baixo abaixo de meio minuto', () => {
    assert.equal(formatDuration(149), '2 min');
  });

  it('usa horas acima de 60 min', () => {
    assert.equal(formatDuration(5400), '1h 30m');
  });
});

describe('summarizeWeek', () => {
  const activity = (startedAt: Date): Activity => ({
    id: startedAt.toISOString(),
    type: 'run',
    startedAt,
    durationSeconds: 600,
    distanceMeters: 2000,
    source: 'paceless',
    sourceName: null,
    sessionTitle: null,
  });
  const now = new Date(2026, 10, 11, 12);
  const thisMonday = new Date(2026, 10, 9, 7);

  it('usa a semana corrente de segunda a domingo quando o plano ainda não começou', () => {
    const futureWindow = { start: new Date(2026, 10, 16), endExclusive: new Date(2026, 10, 23) };
    const week = summarizeWeek([activity(thisMonday)], now, futureWindow);
    assert.equal(week.workouts, 1);
    assert.equal(week.distanceMeters, 2000);
  });

  it('sem janela de plano, conta a semana corrente', () => {
    assert.equal(summarizeWeek([activity(thisMonday)], now).workouts, 1);
  });

  it('com plano em andamento, usa a janela do plano', () => {
    const currentWindow = { start: new Date(2026, 10, 9), endExclusive: new Date(2026, 10, 16) };
    const earlier = activity(new Date(2026, 10, 8, 7));
    assert.equal(summarizeWeek([earlier, activity(thisMonday)], now, currentWindow).workouts, 1);
  });
});

describe('filterShowsDistance', () => {
  it('esconde distancia so no filtro de fortalecimento', () => {
    assert.equal(filterShowsDistance('Fortalecimento'), false);
    assert.equal(filterShowsDistance('Todas'), true);
    assert.equal(filterShowsDistance('Corrida'), true);
  });
});
