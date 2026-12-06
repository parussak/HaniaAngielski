# Architektura — mapa kodu

Gdzie w kodzie jest dana odpowiedzialność i jakich granic pilnujemy. Zasady działania opisują [nauka](03-nauka.md) i [zapis](06-zapis.md); tu jest tylko „gdzie”. Diagramy (warstwy, przepływ akcji, start sesji, kontrolery, model danych i zapis, treść i audio): [diagramy architektury](diagramy-architektury.md). Poprzednia wersja, z opisem realizacji kolejnych decyzji i etapów refaktoringu: [archiwum](archiwum/architektura-do-2026-11-13.md).

## Warstwy i przepływ

```
widok (views/) ──data-action──▶ app/events.ts ──(właściciel z app/actions.ts)──▶ kontroler (controllers/)
                                                        │
                    logika (learning/, materials/, house/) ◀┤
                                                        ▼
                         controllers/progress.ts: mutate ──▶ zapis (storage, sync, Firebase)
                                                        │
                                   app/renderer.ts ◀────┘  (odświeżenie ekranu)
```

- **Widoki** (`src/views/`) renderują stan i przyciski z `data-action`. Nie zapisują wyników i nie zawierają reguł konkretnego języka.
- **Spis akcji** (`app/actions.ts`): jedyne miejsce z nazwami akcji `data-action` i ich właścicielami (`app`, `speech`, `house`, `account`, `backup`, `navigation`, `starts`, `answers`, `reading`, `preview`). „Kto obsługuje akcję X?” — wyszukaj `'X'` w tym pliku. Widok buduje atrybuty przez `act('X', payload)` lub `button('X', …)` z `ui.ts`, więc nazwa spoza spisu się nie skompiluje. Kontroler przyjmuje `...[action, payload]: OwnerCall<'<właściciel>'>`, sprawdza `isOwnedBy('<właściciel>', action)` i obsługuje swoje akcje wyczerpującym `switch (action)` z `default: return unhandled(action)` — akcja ze spisu bez obsługi też się nie skompiluje. `events.ts` wybiera kontroler według właściciela; nauka (`learning.ts`) przekazuje `starts`, `answers` i `reading` ich kontrolerom. `tests/action-registry.test.ts` pilnuje: jeden właściciel na akcję, kontroler obsługuje dokładnie swoje akcje, widoki nie piszą `data-action=` ręcznie. **Dane akcji** (`data-*`) opisuje schemat `payloadSchema` w `app/action-payloads.ts`: dla każdej akcji lista pól (tekst, liczba, znacznik; wymagane lub opcjonalne) i z niego wynikają typy. Widok zapisuje je przez `act('X', {pole: wartość})` (kompilator wymaga kompletu wymaganych pól), a jedyne miejsce czytające `dataset` do payloadu to `readCall()` w `events.ts`; brak wymaganego pola albo nieznana nazwa akcji oznacza, że nic się nie dzieje. Kontroler i planer dostają typowany obiekt, nie element DOM. `tests/action-payload.test.ts` pilnuje schematu i zgodności `act()` z odczytem, a `tests/action-registry.test.ts`, że `controllers/` i `learning/` nie sięgają do `dataset`. Przeciąganie (`gap-drag.ts`, `house-drag.ts`) i odświeżanie ekranu (`renderer.ts`) czytają `dataset` do własnych celów (stan gestu, fokus), nie do payloadu akcji.
- **Kontrolery** (`src/controllers/`) obsługują akcje, korzystają z logiki i usług przekazanych jako argumenty. Żaden nie importuje `main.ts`.
- **Logika** (`src/learning/`, `src/materials/`, `src/house/`) to czyste funkcje: bez DOM, Firebase i IndexedDB. Nie zna kursów ani modułów z nazwy (np. Food).
- **Zmiana wyników** zawsze przechodzi przez `mutate` w `controllers/progress.ts`: praca na kopii, kontrola wersji konta, potwierdzenie zapisu przed aktualizacją interfejsu.
- **`main.ts`** tylko uruchamia i łączy części; nie wracamy do umieszczania w nim logiki.
- **`AppState`** (`app/state.ts`) to stan otwartego interfejsu, nie zapisywany jako całość. Kontrolery go nie importują: każdy przyjmuje własny wąski interfejs `*State` (np. `AppControllerState`, `LearningState`), który `AppState` spełnia strukturalnie; to, co leży poza stanem (potwierdzenie, PWA, zapis), dostaje jako jawne porty. Pilnuje tego `tests/refactor-boundaries.test.ts`.
- **Brak fasad.** Kod importuje wprost z właściwego modułu `learning/` (`model`, `questions`, `session`, `statistics`, `backup`); `src/core.ts` i `src/adventure.ts` nie istnieją, a test granic pilnuje, żeby nie wróciły.

Granice importów pilnuje `tests/refactor-boundaries.test.ts` (np. domek nie zależy od modułu map i nagród).

## Gdzie co jest

### Aplikacja i ekrany

| Odpowiedzialność | Pliki |
| --- | --- |
| Rozruch, odczyt konta, blokada drugiej karty | `app/startup.ts` |
| Lista ekranów (`screens`), rejestr widoków, nawigacja i cofanie | `app/state.ts`, `app/views.ts`, `app/navigation.ts` |
| Odświeżanie ekranu, fokus, blokada przy zapisie, przerwanie dźwięku przy zmianie kontekstu | `app/renderer.ts` |
| Kliknięcia, formularze, skrót → w czytance, przeciąganie słów do luk | `app/events.ts`, `app/reading-shortcut.ts`, `app/gap-drag.ts` |
| Spis akcji `data-action`, typ `AppAction`, właściciel akcji | `app/actions.ts` |
| Dane akcji (schemat, typy, odczyt z elementu) | `app/action-payloads.ts` |
| Odczyt formularzy i pól do typowanych danych (konto, plik kopii, ustawienia nauki); kontrolery nie widzą DOM-u ani `window` — okno wchodzi jako port (`confirm`, `reload`) | `app/form-payloads.ts` |
| Akcje całej aplikacji (instalacja i aktualizacja PWA, przejście na ekran) i odsłuchanie | `controllers/app.ts`, `controllers/speech.ts` |
| Selektory stanu (np. bieżąca lekcja) | `app/selectors.ts` |
| Menu i etykiety mobilne | `views/shell.ts` |
| Strona startowa, następny krok | `views/home.ts`, `next-step.ts` |
| Katalog map i modułów, widok mapy i wprowadzeń | `views/catalog.ts`, `adventure-view.ts` |
| Ekran ćwiczenia, błąd, poprawka | `views/study.ts` (+ `study-page.ts`, `study-answer.ts`, `study-feedback.ts`) |
| Numery zadań sesji i podgląd ukończonego (D-81): reguła ukończenia / akcje (bez portu zapisu) / ekran / wpisany tekst na czas podglądu | `learning/task-progress.ts` / `controllers/task-preview.ts` / `views/task-screen.ts`, `views/task-navigator.ts`, `views/task-preview.ts` / `app/answer-draft.ts` |
| Podsumowanie zakończonej sesji | `views/summary.ts` |
| Plansze par i luk, sceny | `views/lesson-activities.ts` |
| Czytanka i pytanie czytanki poza nią (zdania z `refs`) | `views/reading.ts` |
| Gramatyka: widok tematów i reguł; wyszukiwarka (zapytanie w stanie przejściowym `grammarQuery`; zapisuje je kontroler, widok tylko stosuje filtr do DOM) | `views/grammar.ts`, `views/grammar-search.ts`, `controllers/grammar-search.ts` |
| Trzy akcje po lekcji, kocie łapki | `views/lesson-summary-actions.ts`, `views/lesson-rating.ts` |
| Kocie rozmówcy w scenach, przydział kotów | `views/scene-actors.ts`, `cats.ts` |
| Zaproszenia (rozgrzewka, finał), ekran rozgrzewek, przygotowanie treningu | `views/cat-invitation.ts`, `views/warmup.ts`, `views/training-preparation.ts` |
| Ustawienia ćwiczeń i ściąga gramatyczna | `views/setup.ts` |
| Kursy i globalne ćwiczenia | `views/courses.ts`, `controllers/courses.ts` |
| Postępy | `views/progress.ts`, `learning/progress-overview.ts` |
| Konto i logowanie | `views/account.ts`, `controllers/account.ts` |
| Kopia: import, eksport, starsza historia | `views/backup.ts`, `controllers/backup.ts` |
| Nazwy wyświetlane aktywności | `learning-labels.ts` |

### Nauka

| Odpowiedzialność | Pliki |
| --- | --- |
| Typy sesji, wyników i ćwiczeń | `learning/model.ts` |
| Nawigacja między ekranami nauki (mapa, wprowadzenie lekcji, następny krok, wznowienie) | `controllers/learning.ts` |
| Rozpoczęcie sesji — powłoka: jedyne miejsce, które pyta o zastąpienie aktywnej sesji (`confirmReplacement`), zmienia stan i otwiera sesję (`applyPlan`, `openSession`) | `controllers/session-start.ts` |
| Rozpoczęcie sesji — decyzje: jaką sesję zbudować, jaki komunikat, co wybrać. Czyste funkcje zwracające `StartPlan` (bez stanu aplikacji, pytań i zapisu); lekcje z mapy / ćwiczenia poza mapą / typy planu | `learning/start-lesson-plans.ts`, `learning/start-practice-plans.ts`, `learning/start-plan.ts` |
| Fiszki na kartkówkę (D-82): zestaw i rundy (czyste funkcje) / planery startu i kolejnej rundy / ekran wyboru, pasek rundy i podsumowanie | `learning/cram.ts` (+ `learning/cram-pairs.ts`: podział na plansze par, D-83) / `learning/start-cram-plans.ts` / `views/cram.ts`; ramka na mapie w `app/views.ts` (`cramFrameShown`); akcje `cram-open`, `cram-open-map`, `cram-toggle` (nawigacja) i `cram-start`, `cram-round` (start sesji) |
| Odpowiedzi w trwającej sesji, plansze par i luk, przejście dalej i nagrody | `controllers/session-answers.ts` |
| Przebieg sesji, pierwsza próba | `learning/session.ts` |
| Pytania, warianty i ocenianie; a/an słówek; porównanie odpowiedzi | `learning/questions.ts`, `answers.ts`, `learning/vocabulary-answer.ts`, `answer-comparison.ts` |
| Plansze: kompletność, zamknięcie, rozmieszczanie słów | `learning/boards.ts` |
| Poprawka po błędzie | `learning/retry.ts` |
| Sceny dialogowe; grupy zadań brane przez lekcję w całości (`storyGroups`) | `learning/scenes.ts` |
| Czytanki (D-68): słowa zdania i słownik pytania; format (kompilacja do zadań); walidacja skompilowanych czytanek; przebieg zdanie po zdaniu, poznane czytanki | `learning/reading-words.ts`, `learning/reading-format.ts`, `learning/reading-validation.ts`, `learning/readings.ts` |
| Gramatyka (D-74): tematy kursu, reguły i ćwiczenia z nich; czyste dopasowanie zapytania wyszukiwarki; odczyt i kontrola pliku tematów | `learning/grammar-topics.ts`, `learning/grammar-search.ts`, `materials/grammar-topics.ts` |
| „Dalej” w czytance i podgląd tłumaczenia (stan ekranu; zapisywane jest tylko przejście do kolejnego pytania) | `controllers/reading.ts` |
| Skład nowych sesji, kolejna lekcja, poziom legendarny | `learning/lesson-variety.ts`, `learning/lesson-flow.ts` |
| Klucze map, wersja lekcji dla postępów | `learning/journey.ts`, `learning/journey-progress.ts` (`lessonForProgress`, `journeyForProgress`), `learning/journey-validation.ts` (walidacja), `learning/lesson-session.ts` (sesja lekcji, nagroda), `learning/adventure-state.ts` (typ `Adventure`) |
| Procent ukończenia | `learning/map-progress.ts` |
| Trening i jego rozmieszczenie | `learning/training.ts` |
| Sekcja 7 + 2, Kocie powtórki, licznik utrwalenia | `learning/section-plan.ts`, `learning/recall.ts`, `learning/retention.ts` |
| Dawne kolejki etapów i premia etapu | `stage-review.ts` |
| Poznany zakres, globalne zestawy, zakres kursu | `learning/known-material.ts`, `learning/course-practice.ts`, `learning/scope.ts` |
| Wartości gwiazdek | `learning/rewards.ts` |
| Statystyki i ocena w łapkach | `learning/statistics.ts` |

### Materiały

| Odpowiedzialność | Pliki |
| --- | --- |
| Model kursu, znaczenia, wariantu językowego | `materials/model.ts` |
| Odczyt biblioteki (`readLibrary` — wspólny dla przeglądarki, testów i budowania), walidacja, słownictwo, dawny format | `materials/library.ts`, `materials/validation.ts`, `materials/vocabulary.ts`, `materials/legacy.ts` |
| Składanie modułu z plików i walidacja treści | `content-validation.ts` |
| Pobieranie plików materiałów | `content.ts` |
| Wczytywanie map z izolacją błędów jednej mapy: `readJourneys` (wstrzyknięty odczyt) / `loadJourneys` (sieć) | `learning/journey-validation.ts`, `services/journeys.ts` |
| Objaśnienia słówek, identyfikator dawnego kursu angielskiego | `materials/presentation.ts`, `materials/identity.ts` |
| Pliki treści | `public/content/` — [format](format-materialow.md) |

### Dźwięk

| Odpowiedzialność | Pliki |
| --- | --- |
| Interfejs `Speaker`: nagranie → synteza → brak dźwięku | `speech.ts` |
| Odtwarzacz nagrań, indeks, normalizacja tekstu, tempa | `speech/recorded-speaker.ts`, `speech/recordings.ts`, `speech/text.ts`, `speech/tempo.ts` |
| Dobór słuchania w sesji, odsłuch odpowiedzi | `learning/listening.ts` |
| Przyciski zwykły / „Wolniej” | `views/speech-controls.ts` |
| Sygnały nagród (D-79): decyzja, który zagrać (czysta) / odtwarzacz z cichą awarią; kontroler woła port `playCue` dopiero po udanym zapisie | `learning/sound-cues.ts` / `sounds.ts`, `controllers/session-answers.ts`; pliki w `public/sounds/` |
| Zgłaszanie problemu (D-80): wypowiedzi na ekranie, kategorie, dokument (czyste) / kolejka, wysyłka i szkic okienka / okno `<dialog>` poza `#app` / zapis `sendReport` | `learning/problem-report.ts` / `controllers/report.ts` / `app/report-dialog.ts`, `views/report-dialog.ts`, `report.css` / `firebase.ts`; ostatnia próba odtwarzania: `speech/recorded-speaker.ts`, `speech/playback.ts`; reguły `firestore.rules` — [opis](zgloszenia-problemow.md) |
| Generator nagrań (poza aplikacją; aplikacja go nie importuje) | `scripts/audio/` — [generowanie audio](generowanie-audio.md) |

### Domek

| Odpowiedzialność | Pliki |
| --- | --- |
| Katalog dekoracji, cen, pokoi, miejsc i warstw | `house/catalog.ts` |
| Portfele kursów, odblokowania, ustawianie, podpora stolika | `house/progress.ts` |
| Nagrody z treści: przedmioty map, pokoje modułów, kontrola powtórzeń (D-67) | `house/rewards.ts` |
| Siatka 24 × 15, rozmiary, kolizje, odczyt starych miejsc | `house/layout.ts` |
| Przeciąganie (Pointer Events, warstwa aplikacji) | `app/house-drag.ts` |
| Ekran domku, pokój, panel ustawiania | `views/house.ts`, `views/house-room.ts`, `views/house-placement.ts` |
| Akcje domku | `controllers/house.ts` |

Szczegóły: [koci domek](koci-domek.md).

### Zapis i offline

| Odpowiedzialność | Pliki |
| --- | --- |
| Zapis zmiany, odtwarzanie starszych błędów | `controllers/progress.ts` |
| Kopia: publiczna walidacja i eksport, części walidatora, integralność historii | `learning/backup.ts`, `learning/backup-validation/`, `history-backup.ts` |
| IndexedDB, archiwum historii | `storage.ts`, `history.ts` |
| Synchronizacja, konflikty, rozdzielenie kont | `sync.ts` |
| Firebase i planowanie synchronizacji | `firebase.ts`, `services/firebase-client.ts`, `services/sync-scheduler.ts` |
| PWA i cache (z nagraniami, zakresy bajtów) | `pwa.ts`, `scripts/build-sw.mjs`, `scripts/service-worker-range.mjs` |

## Style

Kolejność arkuszy: `style.css`, `theme.css`, `adventure.css`, `home.css`, `courses.css`, `progress.css`. Nie zmieniaj jej przy porządkowaniu importów — późniejsze nadpisują wcześniejsze.

## Znane ograniczenia

- Izolacja błędów obejmuje pliki map, ale nie pliki modułu ani rejestru kursów — [odporność map](odpornosc-map.md).
- W prezentacji zostały szczegóły Food i angielskiego: opisy rozmówek, etykieta podstawowych fiszek, odznaka pierwszej mapy. Przed publikacją kolejnego języka trzeba je sprawdzić — [gotowość na francuski i włoski](rozwoj-jezykow.md).
- Statystyki i historia obejmują całe konto; wybór kursu ogranicza katalogi, dobór ćwiczeń, domek i portfel.

## Przy zmianie kodu

Zacznij od wiersza tabeli powyżej i testów tego obszaru ([testy](07-testy.md)). Nie zmieniaj formatu postępów przy zmianie wyglądu. Zmiana granic odpowiedzialności to zmiana architektury — opisz ją tutaj, a nie w osobnym raporcie.
