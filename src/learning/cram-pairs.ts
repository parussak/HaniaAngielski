import { isCorrect, questionFor } from './questions.ts';
import type { Exercise, Item, Module } from './model.ts';

// D-83: podział haseł kartkówki na plansze „Dobierz w pary” (2–3 pary na planszy, wygodne na telefonie).
const MAX_PAIRS = 3;

/** Dwa hasła mogą stać na jednej planszy, gdy żadne tłumaczenie nie pasuje do drugiego hasła ani się z nim nie powtarza. */
const compatible = (a: Exercise, b: Exercise) => a.prompt !== b.prompt && !isCorrect(a, b.answers[0]) && !isCorrect(b, a.answers[0]);

/**
 * Dzieli hasła (w podanej kolejności) na plansze po 2–3. Hasło bez miejsca na żadnej planszy
 * (np. cała reszta ma to samo tłumaczenie) zostaje samo; zwykle jedną resztę da się dołączyć do planszy
 * albo wyrównać do 2+2, więc ostatnia plansza nie ma jednej pary.
 */
export function cramBoards(modules: Module[], items: Item[]): Item[][] {
    const questions = new Map(items.map(i => [i, questionFor(modules, i)]));
    const fits = (board: Item[], item: Item) => board.every(b => compatible(questions.get(b)!, questions.get(item)!));
    const rest = [...items], boards: Item[][] = [];
    while (rest.length) {
        const board = [rest.shift()!];
        for (let i = 0; i < rest.length && board.length < MAX_PAIRS;) {
            if (fits(board, rest[i])) board.push(...rest.splice(i, 1)); else i++;
        }
        boards.push(board);
    }
    for (const single of boards.filter(b => b.length === 1)) {
        if (single.length !== 1 || !boards.includes(single)) continue;
        const room = boards.find(b => b !== single && b.length < MAX_PAIRS && fits(b, single[0]));
        if (room) { room.push(single[0]); boards.splice(boards.indexOf(single), 1); continue; }
        // Plansza z trzech oddaje jedno hasło, żeby powstało 2+2.
        for (const full of boards) {
            const donor = full.length === MAX_PAIRS ? full.find(i => fits(single, i)) : undefined;
            if (donor) { full.splice(full.indexOf(donor), 1); single.push(donor); break; }
        }
    }
    return boards;
}
