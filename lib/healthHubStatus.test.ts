import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { DeviceConnection } from '@/lib/connectedDevices';
import { CHECKING_SUBTITLE, reconcileAccess } from '@/lib/healthHubStatus';

function connection(status: DeviceConnection['status']): DeviceConnection {
  return {
    id: 'connection-1',
    status,
    connectedAt: new Date('2026-01-01T00:00:00.000Z'),
    lastSyncAt: null,
    grantedScopes: ['workouts'],
  };
}

describe('CHECKING_SUBTITLE', () => {
  it('keeps the PT-BR copy while the connection is being checked', () => {
    assert.equal(CHECKING_SUBTITLE, 'Verificando conexão…');
  });
});

describe('reconcileAccess', () => {
  it('marks a connected device as error when access was revoked', () => {
    const result = reconcileAccess(connection('connected'), false);
    assert.equal(result?.status, 'error');
    assert.equal(result?.id, 'connection-1');
  });

  it('keeps a connected device unchanged when access is granted', () => {
    const input = connection('connected');
    assert.equal(reconcileAccess(input, true), input);
  });

  it('keeps a disconnected device unchanged without access', () => {
    const input = connection('disconnected');
    assert.equal(reconcileAccess(input, false), input);
  });

  it('returns null when there is no connection', () => {
    assert.equal(reconcileAccess(null, false), null);
  });
});
