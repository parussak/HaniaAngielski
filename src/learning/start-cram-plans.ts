import { cramFailed, makeCramRound, makeCramSession } from './cram.ts';
import { newSessionConfirm, type StartInput, type StartPlan } from './start-plan.ts';

/** D-82: planery „Fiszek na kartkówkę”. Czyste funkcje (patrz `start-plan.ts`); bez gwiazdek i zaliczania map. */

/** Runda 1: wszystkie hasła zaznaczonych tematów wybranego modułu. */
export function planCramStart(input: StartInput): StartPlan {
    const module = input.selected;
    if (!module?.wordTopics?.length) return { kind: 'ignore' };
    const session = makeCramSession(input.modules, module, input.cramTopicIds ?? [], input.cramMethod ?? input.answerMode);
    if (!session) return { kind: 'notice', text: 'Zaznacz co najmniej jeden temat, żeby zacząć.' };
    return { kind: 'open', session, confirm: newSessionConfirm, resetRewards: true };
}

/** Kolejna runda z podsumowania ostatniej kartkówki: tylko błędne fiszki. */
export function planCramRound(input: StartInput): StartPlan {
    const last = input.lastSession;
    if (!last?.cram || !last.completedAt) return { kind: 'ignore' };
    if (!cramFailed(last).length) return { kind: 'notice', text: 'Wszystkie fiszki z tej kartkówki są opanowane. Brawo!' };
    const session = makeCramRound(input.modules, last, last.answerMode);
    if (!session) return { kind: 'ignore' };
    return { kind: 'open', session, confirm: newSessionConfirm, resetRewards: false };
}
