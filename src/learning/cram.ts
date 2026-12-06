import { keyFor, plainItem, type AnswerMode, type Item, type Module, type Session, type Word } from './model.ts';
import { cramBoards } from './cram-pairs.ts';
import { inputFor, questionFor, shuffle } from './questions.ts';

/** D-83: sposób ćwiczenia kartkówki. `mixed` zostaje tylko dla rund sesji zapisanych przed D-83. */
export type CramMethod = AnswerMode | 'pairs';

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

/** Wpisywanie i wybór są bezwarunkowe (D-83): kartkówka nie korzysta z reguły „część fiszek wymaga wyboru”. */
function arrange(modules: Module[], items: Item[], method: CramMethod, avoidFirst?: string): Item[] {
    if (method === 'pairs') {
        const boards = cramBoards(modules, items);
        if (boards.length > 1 && boards[0].some(i => i.key === avoidFirst)) boards.push(boards.shift()!);
        return boards.flatMap(board => board.map(item => { item.input = 'choice'; if (board.length > 1) item.pairGroup = board[0].key; return item; }));
    }
    let n = 0;
    for (const item of items) item.input = method === 'mixed' ? inputFor(questionFor(modules, item), n++ % 2 ? 'text' : 'choice', 'flashcards') : method;
    return items;
}

function session(modules: Module[], module: Module, items: Item[], method: CramMethod, cram: NonNullable<Session['cram']>, avoidFirst?: string): Session {
    return { fixedLength: true, id: crypto.randomUUID(), moduleId: module.id, mode: 'flashcards', answerMode: method === 'pairs' ? 'choice' : method, previous: false, startedAt: new Date().toISOString(), completedAt: null, items: arrange(modules, items, method, avoidFirst), index: 0, phase: 'question', lastCorrect: null, attempts: [], repeatKeys: [], cram: method === 'pairs' ? { ...cram, method } : cram };
}

/** Runda 1: cały zestaw w losowej kolejności; `null`, gdy nic nie wybrano. */
export function makeCramSession(modules: Module[], module: Module, topicIds: readonly string[], method: CramMethod): Session | null {
    const words = cramWords(module, topicIds);
    if (!words.length) return null;
    const items: Item[] = shuffle(words).map(w => ({ key: keyFor(module, 'word', w.id), moduleId: module.id, version: w.rev ?? 1, type: 'word', id: w.id, input: 'text' }));
    return session(modules, module, items, method, { round: 1, total: words.length });
}

/** Kolejna runda: tylko błędne fiszki poprzedniej, w nowej kolejności; `null`, gdy nie ma błędnych. */
export function makeCramRound(modules: Module[], previous: Session, answerMode: AnswerMode, random = Math.random): Session | null {
    const module = modules.find(m => m.id === previous.moduleId), failed = cramFailed(previous);
    if (!previous.cram || !module || !failed.length) return null;
    const last = failed.at(-1)!.key;
    let items = shuffle(structuredClone(failed).map(plainItem), random);
    // Ta sama fiszka nie wraca dwa razy z rzędu na styku rund.
    if (items.length > 1 && items[0].key === last) items = [...items.slice(1), items[0]];
    // D-83: runda błędów używa sposobu, którym ćwiczono rundę 1.
    const method: CramMethod = previous.cram.method ?? answerMode;
    return session(modules, module, items, method, { round: previous.cram.round + 1, total: previous.cram.total }, last);
}

/** Ramka „Naucz się na kartkówkę” na końcu mapy: tylko moduł z tematami i tylko ostatnia mapa modułu (jak finał). */
export const cramFrameShown = (module: Pick<Module, 'wordTopics'> | undefined, lastMapOfModule: boolean): boolean => lastMapOfModule && !!module?.wordTopics?.length;
