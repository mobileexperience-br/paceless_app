import { HIGH_RPE_MIN } from './rules.ts';
import type { Verdict, WeekInputs } from './types.ts';

const HOLD_TEXT = 'Semana boa! Vamos repetir com a mesma carga para consolidar.';
const REPEAT_SLOW_TEXT = 'Faltaram treinos para fechar a semana. Vamos repetir, sem pressa.';
const REPEAT_WEEK_ONE_TEXT = 'Vamos repetir a semana 1 com calma para ganhar base.';
const PAUSE_TEXT =
  'Você relatou dor que interrompeu a corrida. Seu plano foi pausado: descanse e, se a dor persistir, procure um profissional de saúde (médico ou fisioterapeuta) antes de voltar.';
const PAIN_REGRESS_TEXT =
  'Você relatou dor. Voltamos 1 semana; tire 2 a 3 dias sem correr. Se a dor continuar, procure orientação profissional.';
const PAIN_REPEAT_TEXT =
  'Você relatou dor. Vamos repetir a semana 1 com calma; tire 2 a 3 dias sem correr. Se a dor continuar, procure orientação profissional.';
const PAIN_HOLD_TEXT =
  'Você relatou dor leve. Vamos manter a mesma carga e observar; não avance enquanto ela estiver presente. Se persistir ou piorar, procure um profissional de saúde.';
const NO_RUN_TEXT = 'Nenhuma corrida nesta semana. Voltamos 1 semana para retomar com calma.';
const COLD_START_REPEAT_TEXT = 'As primeiras corridas pediram cautela. Vamos repetir a semana 1 para ganhar base.';
const COLD_START_HOLD_TEXT = 'Vamos consolidar a semana 1 antes de avançar.';

function weeksText(steps: number): string {
  return steps === 1 ? '1 semana' : `${steps} semanas`;
}

function highRpeCount(inputs: WeekInputs): number {
  return inputs.rpeValues.filter((value) => value >= HIGH_RPE_MIN).length;
}

function baseReason(verdict: Verdict, inputs: WeekInputs): string {
  switch (verdict.ruleId) {
    case 'pause_pain_stop':
      return PAUSE_TEXT;
    case 'regress_pain':
      return verdict.decision === 'repeat' ? PAIN_REPEAT_TEXT : PAIN_REGRESS_TEXT;
    case 'hold_pain_mild':
      return PAIN_HOLD_TEXT;
    case 'hold_consolidate':
      return HOLD_TEXT;
    case 'regress_gap_28':
    case 'regress_gap_14':
    case 'regress_gap_7':
      if (verdict.decision === 'repeat') return REPEAT_WEEK_ONE_TEXT;
      return `Você ficou ${inputs.daysSinceLastRun ?? 0} dias sem correr. Voltamos ${weeksText(verdict.steps)} para retomar com segurança.`;
    case 'regress_no_run':
      if (verdict.decision === 'repeat') return REPEAT_WEEK_ONE_TEXT;
      return NO_RUN_TEXT;
    case 'repeat_rpe':
      return highRpeCount(inputs) === 1
        ? '1 corrida ficou muito pesada. Vamos repetir a semana.'
        : `${highRpeCount(inputs)} corridas ficaram muito pesadas. Vamos repetir a semana.`;
    case 'repeat_under_minimum':
      return REPEAT_SLOW_TEXT;
    case 'cold_start_repeat':
      return COLD_START_REPEAT_TEXT;
    case 'cold_start_hold':
      return COLD_START_HOLD_TEXT;
    case 'advance':
      return `Você completou ${inputs.done} corridas com esforço tranquilo. Bora para a semana ${inputs.weekNumber + 1}!`;
  }
}

export function reasonFor(verdict: Verdict, inputs: WeekInputs): string {
  const base = baseReason(verdict, inputs);
  if (!verdict.capped || verdict.capSeconds === null) return base;
  const minutes = Math.floor(verdict.capSeconds / 60);
  return `${base} Avançamos com a sessão mais longa limitada a ${minutes} min para subir com segurança.`;
}
