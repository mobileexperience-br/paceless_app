import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { outcomeOf } from './activityOutcome.ts';

describe('outcomeOf', () => {
  it('limite diario (P0001 activity_quota_exceeded) vira quota, nao transient', () => {
    assert.equal(outcomeOf({ code: 'P0001', message: 'activity_quota_exceeded' }), 'quota');
  });

  it('outro P0001 continua transient', () => {
    assert.equal(outcomeOf({ code: 'P0001', message: 'some_other_raise' }), 'transient');
  });

  it('erros 22/23 sao rejected', () => {
    assert.equal(outcomeOf({ code: '23514', message: 'check violation' }), 'rejected');
    assert.equal(outcomeOf({ code: '22P02', message: 'invalid input' }), 'rejected');
  });

  it('sem codigo ou com codigo de rede vira transient', () => {
    assert.equal(outcomeOf({}), 'transient');
    assert.equal(outcomeOf({ code: '08006', message: 'connection failure' }), 'transient');
  });
});
