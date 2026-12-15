import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { clarityScreenName, isPausedScreen } from './clarityScreens.ts';

describe('clarityScreenName', () => {
  it('rotas principais recebem nomes estaveis', () => {
    assert.equal(clarityScreenName('/', {}), 'Inicio');
    assert.equal(clarityScreenName('/plan', {}), 'Plano');
    assert.equal(clarityScreenName('/profile', {}), 'Perfil');
  });

  it('treino com sessao vira Treino, sem sessao vira CorridaLivre', () => {
    assert.equal(clarityScreenName('/workout/atual', { session: 'abc' }), 'Treino');
    assert.equal(clarityScreenName('/workout/atual', {}), 'CorridaLivre');
  });

  it('resumo de treino tem prioridade sobre a rota dinamica de treino', () => {
    assert.equal(clarityScreenName('/workout/summary', {}), 'ResumoTreino');
  });

  it('ids dinamicos nunca entram no nome', () => {
    assert.equal(clarityScreenName('/plan/session/abc-123', {}), 'PlanoSessao');
    assert.equal(clarityScreenName('/plan/week/3', {}), 'PlanoSemana');
  });

  it('subtelas do perfil recebem nomes proprios', () => {
    assert.equal(clarityScreenName('/profile/account', {}), 'MinhaConta');
    assert.equal(clarityScreenName('/profile/privacy-settings', {}), 'Privacidade');
  });

  it('rota desconhecida vira Outra, nunca o caminho cru', () => {
    assert.equal(clarityScreenName('/algo/123/secreto', {}), 'Outra');
    assert.equal(clarityScreenName('/profile/xyz', {}), 'Outra');
  });
});

describe('isPausedScreen', () => {
  it('telas sensiveis sao pausadas', () => {
    assert.equal(isPausedScreen('MinhaConta'), true);
    assert.equal(isPausedScreen('Login'), true);
    assert.equal(isPausedScreen('FrequenciaCardiaca'), true);
    assert.equal(isPausedScreen('Perfil'), true);
    assert.equal(isPausedScreen('Preferencias'), true);
  });

  it('treino, corrida livre e resumo ficam pausados (mapa, GPS e FC ao vivo)', () => {
    assert.equal(isPausedScreen('Treino'), true);
    assert.equal(isPausedScreen('CorridaLivre'), true);
    assert.equal(isPausedScreen('ResumoTreino'), true);
  });

  it('telas comuns continuam gravando', () => {
    assert.equal(isPausedScreen('Inicio'), false);
    assert.equal(isPausedScreen('Plano'), false);
  });
});
