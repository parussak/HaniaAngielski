import type { AppState } from '../app/state.ts';
import { cramWords } from '../learning/cram.ts';
import type { Session } from '../learning/model.ts';
import { cramFailed, cramMastered } from '../learning/cram.ts';
import { targetLanguage } from '../learning/scope.ts';
import { polishCount } from '../polish-count.ts';
import { act, button, e } from '../ui.ts';

// D-82: „Naucz się na kartkówkę” — wybór tematów, podgląd zestawu, pasek rundy i podsumowanie rundy.
const cards = (n: number) => polishCount(n, 'fiszka', 'fiszki', 'fiszek');
const topicName = (t: { lesson?: string; title: string }) => t.lesson ? `${t.lesson} — ${t.title}` : t.title;

/** Wejście z ekranu modułu; tylko moduł z tematami ma ten przycisk. */
export function cramEntryView(state: Readonly<AppState>) {
    if (!state.selected.wordTopics?.length) return '';
    return `<section class="extra-training"><h2>Naucz się na kartkówkę</h2><p>Wybierz tematy zapowiedziane przez nauczyciela i powtórz wszystkie ich fiszki, także te, które już znasz.</p><button class="secondary" ${act('cram-open')}>Naucz się na kartkówkę →</button></section>`;
}

export function cramView(state: Readonly<AppState>) {
    const module = state.selected, topics = module.wordTopics ?? [], chosen = state.cramTopicIds;
    const words = cramWords(module, chosen), lang = targetLanguage(module);
    const list = topics.map(t => {
        const on = chosen.includes(t.id);
        return `<li><button type="button" class="cram-topic${on ? ' is-selected' : ''}" aria-pressed="${on}" ${act('cram-toggle', { id: t.id })}><span class="cram-check" aria-hidden="true">${on ? '✓' : ''}</span><span><strong>${e(topicName(t))}</strong><small>${cards(t.wordIds.length)}</small></span></button></li>`;
    }).join('');
    const chosenNames = topics.filter(t => chosen.includes(t.id)).map(topicName);
    const preview = words.length
        ? `<p role="status" class="cram-count"><strong>${cards(words.length)}</strong> z: ${e(chosenNames.join(', '))}</p><details class="cram-words"><summary>Zobacz wszystkie hasła (${words.length})</summary><ul>${words.map(w => `<li><span lang="${e(lang)}">${e(w.back)}</span> — ${e(w.front)}</li>`).join('')}</ul></details>`
        : '<p role="status" class="cram-count">Zaznacz co najmniej jeden temat, żeby zobaczyć fiszki.</p>';
    // D-83: trzy sposoby; wybór zapisuje się w `cramMethod`, nie w `answerMode` innych ekranów.
    const modes = ([['text', 'Wpisuję ręcznie'], ['choice', 'Wybieram odpowiedź'], ['pairs', 'Dobieram w pary']] as const)
        .map(([v, l]) => `<label><input type="radio" name="cramMethod" value="${v}" ${state.cramMethod === v ? 'checked' : ''}><span>${l}</span></label>`).join('');
    const back = state.cramFrom === 'map' ? `<button class="back" ${act('map', { id: module.id, journey: state.selectedJourneyKey })}>← Mapa</button>` : `<button class="back" ${act('module', { id: module.id })}>← ${e(module.name)}</button>`;
    return `${back}<div class="eyebrow">MODUŁ ${module.order} · KARTKÓWKA</div><h1>Naucz się na kartkówkę</h1><p class="lead">Zaznacz tematy z zapowiedzi nauczyciela. Przećwiczysz wszystkie ich fiszki, a błędne wrócą w kolejnych rundach.</p>
<section class="panel"><fieldset><legend>Tematy</legend><ul class="cram-topics">${list}</ul></fieldset>${preview}<fieldset><legend>Sposób ćwiczenia</legend><div class="segmented">${modes}</div></fieldset>${words.length ? button('cram-start', 'Zaczynam →') : '<button class="primary" type="button" disabled>Zaczynam →</button>'}</section>`;
}

/** Pasek rundy w ekranie nauki: numer rundy, bieżąca fiszka i opanowane względem całości. */
export function cramProgressView(s: Session) {
    if (!s.cram) return '';
    const done = s.attempts.filter(a => a.first && !s.repeatKeys.includes(a.key)).length;
    const mastered = s.cram.total - s.items.length + done;
    return `<p class="cram-status" role="status">Runda ${s.cram.round} · fiszka ${Math.min(s.index + 1, s.items.length)} z ${s.items.length} · opanowane ${mastered} z ${s.cram.total}</p>`;
}

/** Podsumowanie rundy: ile opanowano i co dalej. */
export function cramSummaryView(s: Session) {
    if (!s.cram) return '';
    const failed = cramFailed(s).length;
    const next = failed
        ? `<p>Do powtórzenia ${cards(failed)}. Następna runda zawiera tylko je.</p>${button('cram-round', `Powtórz błędne (${failed})`)}`
        : '<p>Wszystkie fiszki są opanowane. Brawo, jesteś gotowa na kartkówkę!</p>';
    return `<section class="cram-summary" role="status"><h2>Runda ${s.cram.round} · opanowane ${cramMastered(s)} z ${s.cram.total}</h2>${next}</section>`;
}
