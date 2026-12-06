import type {Journey, JourneyIssue} from '../learning/journey.ts';
import type { CramMethod } from '../learning/cram.ts';
import type { CatCatalog } from '../cats.ts';
import { emptyProgress, type AnswerMode, type Backup, type Mode, type Module, type Progress, type Session } from '../learning/model.ts';
import type { AccountUser } from '../firebase.ts';
import type { Course } from '../materials/model.ts';
import type { ReportDraft } from '../learning/problem-report.ts';
import type { TaskPreview } from '../learning/task-progress.ts';
// Jedyna lista ekranów: typ `Screen` i przywracanie historii (`navigation.ts`) korzystają z niej obie.
export const screens = ['home', 'setup', 'study', 'progress', 'backup', 'account', 'summary', 'map', 'lesson-intro', 'house', 'journeys', 'module-list', 'courses', 'course-practice', 'grammar', 'warmup', 'cram'] as const;
export type Screen = typeof screens[number];
// Transient application state only. Stored Progress and Backup formats are unchanged.
export class AppState {
    boardError?: {key:string;answer:string;keys?:string[]};
    /** D-81: podglądane ukończone zadanie; nie jest zapisywane — po odświeżeniu wraca bieżące. */
    taskPreview?: TaskPreview;
    /** D-68: sentences of the reading on screen; not saved — a refresh returns to the last answered question. */
    readingShown?: {sessionId:string;count:number};
    /** D-68: the translation the learner tapped; a preview changes no progress. */
    readingPeek?: {sessionId:string;sentence:string;word?:string};
    readingQuestionPeek?: {sessionId:string;key:string;term:string};
    /** D-80: zgłoszenie problemu, które Hania właśnie robi; nie jest zapisywane z postępami. */
    report?: ReportDraft;
    courses: Course[] = [];
    selectedCourseId = '';
    modules: Module[] = [];
    catCatalog: CatCatalog | null = null;
    progress: Progress = emptyProgress();
    screen: Screen = 'home';
    journeys: Journey[] = [];
    journeyIssues: JourneyIssue[] = [];
    selectedJourneyKey = '';
    /** D-82: tematy zaznaczone do „Fiszek na kartkówkę”; stan ekranu, nie jest zapisywany. */
    cramTopicIds: string[] = [];
    /** Skąd Hania weszła do kartkówki: od tego zależy, dokąd prowadzi „wstecz”. */
    cramFrom: 'module' | 'map' = 'module';
    /** D-83: sposób ćwiczenia na ekranie kartkówki; osobno od `answerMode` innych ekranów. */
    cramMethod: CramMethod = 'text';
    introLessonId = '';
    chosenDecoration = 'pillow';
    houseOverview = true;
    roomDiscovery?: {session:string;room:string};
    chosenRoom = 'salon';
    houseTab: 'shop' | 'storage' = 'shop';
    houseEditing = false;
    lastReward = 0;
    lastStageReward = 0;
    olderSessions: Session[] = [];
    olderHead: string | null | undefined;
    viewedHistory = '';
    selected!: Module;
    mode: Mode = 'flashcards-basic';
    answerMode: AnswerMode = 'mixed';
    previous = false;
    pending: Backup | null = null;
    notice = '';
    /** Zapytanie z wyszukiwarki gramatyki; nie jest zapisywane. */
    grammarQuery = '';
    storageError = '';
    busy = false;
    ready = false;
    lastSession: Session | null = null;
    renderedScreen = '';
    user: AccountUser | null = null;
    guestProgress = emptyProgress();
    accountError = '';
    accountNotice = '';
    registerAccount = false;
    accountSection = 'name';
    authWorking = false;
    reauthNeeded = false;
}
