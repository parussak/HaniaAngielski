# Francuski Hani

## Stan obecny

Użytkowniczka potwierdziła bardzo podstawowy poziom francuskiego Hani i naukę na podstawie podręcznika. W aplikacji jest kurs `francuski-hani` z jednym modułem: **Unité 7** (`francuski-unite-7`, folder `public/content/francuski-hani/07-unite-7/`). Zawiera wyłącznie powtórkę słownictwa „Części ciała” do kartkówki — 12 haseł ze s. 41, zad. 1, uruchamianą z ekranu modułu przez „Naucz się na kartkówkę” (D-82, D-83). Moduł nie ma mapy, lekcji, gramatyki, nagrań ani pozostałych ćwiczeń ze strony. `cwiczenia.json` jest pusty, a `quiz.json` to pytania wyboru zbudowane z tych samych 12 haseł (format wymaga co najmniej jednego zadania w module). Tytuł i wydanie podręcznika pozostają nieustalone.

## Uzgodniony kierunek

Język nauki: **francuski**. Język objaśnień: **polski**, określony osobno dla kursu — [D-12](../decyzje.md).

Polskie objaśnienia, materiał podręcznikowy i wspólne mechanizmy aplikacji, z zakresem oddzielonym od angielskiego. Mapy wprowadzają wymagane elementy modułu, a treningi utrwalają wcześniejsze treści, również bezbłędne.

## Do ustalenia

- Tytuł, wydanie, poziom i zakres pierwszej próbki podręcznika — [U-10](../decyzje.md#u-10).
- Akcenty, rodzajniki, elizje, dopuszczalne warianty i kierunek odpowiedzi — [U-06](../decyzje.md#u-06).
- Ewentualne rozszerzenia wspólnego formatu — [U-01](../decyzje.md#u-01). Podstawowa reprezentacja kursu, wybór w interfejsie i oddzielenie wyników są już wdrożone; czekają na rzeczywiste materiały francuskie.

Nie przyjmujemy automatycznego ignorowania akcentów. W zestawie „Części ciała” poprawna jest pełna forma z rodzajnikiem i akcentami (`la tête`); `tête` i `la tete` są błędem, a `l’oreille` i `l'oreille` są równoważne — wynika to z domyślnego porównywania odpowiedzi, bez osobnych reguł. Ogólna polityka francuskich rodzajników i akcentów pozostaje otwarta (U-06).
