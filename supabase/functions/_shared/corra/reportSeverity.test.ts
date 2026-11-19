import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isReportReason, reviewDueAt, severityOf } from './reportSeverity.ts';

describe('reportSeverity', () => {
  it('assedio, violencia e menor sao graves', () => {
    assert.equal(severityOf('harassment'), 'high');
    assert.equal(severityOf('violence'), 'high');
    assert.equal(severityOf('minor'), 'high');
  });

  it('spam, perfil falso e outros sao normais', () => {
    assert.equal(severityOf('spam'), 'normal');
    assert.equal(severityOf('fake'), 'normal');
    assert.equal(severityOf('other'), 'normal');
  });

  it('valida motivo e prazo de 24h', () => {
    assert.equal(isReportReason('spam'), true);
    assert.equal(isReportReason('outro'), false);
    assert.equal(reviewDueAt(new Date('2026-11-18T12:00:00Z')).toISOString(), '2026-11-19T12:00:00.000Z');
  });
});
