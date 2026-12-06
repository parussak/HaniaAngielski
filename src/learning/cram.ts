import { keyFor, type AnswerMode, type Item, type Module, type Session, type Word } from './model.ts';
import { inputFor, questionFor, shuffle } from './questions.ts';

// D-82: „Fiszki na kartkówkę”. Pierwsza runda to wszystkie hasła wybranych tematów, każda kolejna
// to osobna sesja z fiszkami błędnymi w poprzedniej — tak jak rundy powtórki etapu (`stageReview`).

/** Hasła zaznaczonych tematów w kolejności modułu, bez powtórek; nieznane tematy są pomijane. */
export function cramWords(module: Module, topicIds: readonly string[]): Word[] {
    const chosen = new Set((module.wordTopics ?? []).filter(t => topicIds.includes(t.id)).flatMap(t => t.wordIds));
    return module.words.filter(w => chosen.has(w.id));
}

/** Fiszki, na których błędnie odpowiedziano w tej rundzie (w kolejności sesji). */
export const cramFailed = (s: Session): Item[] => s.items.filter(i => s.repeatKeys.includes(i.key));

/** Ile fiszek całego zestawu jest już opanowanych po zakończeniu rundy: wszystkie bez tych, które nadal są błędne. */
export const cramMastered = (s: Session): number => (s.cram?.total ?? 0) - cramFailed(s).length;

function session(modules: Module[], module: Module, items: Item[], answerMode: AnswerMode, cram: NonNullable<Session['cram']>): Session {
    let n = 0;
    for (const item of items) item.input = inputFor(questionFor(modules, item), answerMode === 'mixed' ? (n++ % 2 ? 'text' : 'choice') : answerMode, 'flashcards');
    return { fixedLength: true, id: crypto.randomUUID(), moduleId: module.id, mode: 'flashcards', answerMode, previous: false, startedAt: new Date().toISOString(), completedAt: null, items, index: 0, phase: 'question', lastCorrect: null, attempts: [], repeatKeys: [], cram };
}

/** Runda 1: cały zestaw w losowej kolejności; `null`, gdy nic nie wybrano. */
export function makeCramSession(modules: Module[], module: Module, topicIds: readonly string[], answerMode: AnswerMode): Session | null {
    const words = cramWords(module, topicIds);
    if (!words.length) return null;
    const items: Item[] = shuffle(words).map(w => ({ key: keyFor(module, 'word', w.id), moduleId: module.id, version: w.rev ?? 1, type: 'word', id: w.id, input: 'text' }));
    return session(modules, module, items, answerMode, { round: 1, total: words.length });
}

/** Kolejna runda: tylko błędne fiszki poprzedniej, w nowej kolejności; `null`, gdy nie ma błędnych. */
export function makeCramRound(modules: Module[], previous: Session, answerMode: AnswerMode, random = Math.random): Session | null {
    const module = modules.find(m => m.id === previous.moduleId), failed = cramFailed(previous);
    if (!previous.cram || !module || !failed.length) return null;
    const last = failed.at(-1)!.key;
    let items = shuffle(structuredClone(failed), random);
    // Ta sama fiszka nie wraca dwa razy z rzędu na styku rund.
    if (items.length > 1 && items[0].key === last) items = [...items.slice(1), items[0]];
    return session(modules, module, items, answerMode, { round: previous.cram.round + 1, total: previous.cram.total });
}
