// Fiszki na kartkówkę (D-82): zestaw z wybranych tematów i rundy powtórek jako osobne sesje.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {engineModule} from './fixtures/engine.ts';
import {validateModules} from '../src/content-validation.ts';
import {emptyProgress,keyFor,type Module,type Progress,type Session} from '../src/learning/model.ts';
import {cramFailed,cramFrameShown,cramMastered,cramWords,makeCramRound,makeCramSession} from '../src/learning/cram.ts';
import {planCramRound,planCramStart} from '../src/learning/start-cram-plans.ts';
import type {StartInput} from '../src/learning/start-plan.ts';
import {next,recordAnswer} from '../src/learning/session.ts';
import {questionFor} from '../src/learning/questions.ts';
import {library} from './materials.ts';
import {moduleById} from './fixtures/select.ts';
import {validSession} from '../src/learning/backup-validation/session.ts';

const ids=(from:number,to:number)=>Array.from({length:to-from+1},(_,i)=>`word-${from+i}`);
// Temat „b” dzieli hasło word-4 z tematem „a” — nie może się powtórzyć w zestawie.
const wordTopics=[
 {id:'a',lesson:'1.1',title:'Pierwszy',wordIds:ids(0,4)},
 {id:'b',lesson:'1.2',title:'Drugi',wordIds:ids(4,5)},
 {id:'c',title:'Trzeci',wordIds:ids(6,11)},
];
const m:Module={...engineModule(),wordTopics};
const modules=[m];
const input=(over:Partial<StartInput>={}):StartInput=>({courseModules:modules,modules,journeys:[],journeyIssues:[],progress:emptyProgress(),answerMode:'text',previous:false,selected:m,currentJourney:undefined,lastSession:null,grammarTopicIds:new Set(),cramTopicIds:[],...over});

/** Przechodzi sesję: pierwsze `wrong` fiszek odpowiada błędnie, resztę dobrze. Zwraca zakończoną sesję. */
function finish(p:Progress,session:Session,wrong:number):Session{
 p.active=session;
 for(let i=0;i<session.items.length;i++){
  const q=questionFor(modules,p.active!.items[p.active!.index]);
  recordAnswer(p,q,i<wrong?'zła odpowiedź':q.answers[0]);
  next(p);
 }
 return p.sessions.at(-1)!;
}

test('puste zaznaczenie nie daje fiszek ani sesji',()=>{
 assert.deepEqual(cramWords(m,[]),[]);
 assert.equal(makeCramSession(modules,m,[],'text'),null);
 const plan=planCramStart(input());
 assert.equal(plan.kind,'notice');
});

test('jeden temat daje tylko jego hasła, w kolejności modułu',()=>{
 assert.deepEqual(cramWords(m,['b']).map(w=>w.id),ids(4,5));
 assert.deepEqual(cramWords(m,['c']).map(w=>w.id),ids(6,11));
});

test('hasło z dwóch zaznaczonych tematów jest raz; nieznany temat jest pomijany',()=>{
 assert.deepEqual(cramWords(m,['a','b']).map(w=>w.id),ids(0,5));
 assert.equal(cramWords(m,['a','b','brak']).length,6);
 assert.equal(cramWords(m,['brak']).length,0);
});

test('sesja kartkówki zawiera cały zestaw, także zestaw większy niż 10 fiszek',()=>{
 const s=makeCramSession(modules,m,['a','b','c'],'text')!;
 assert.equal(s.items.length,12);
 assert.equal(s.mode,'flashcards');
 assert.equal(s.scope,undefined);
 assert.deepEqual(s.cram,{round:1,total:12});
 assert.deepEqual(new Set(s.items.map(i=>i.key)),new Set(ids(0,11).map(id=>keyFor(m,'word',id))));
 assert.equal(new Set(s.items.map(i=>i.key)).size,12);
 assert.ok(s.items.every(i=>i.type==='word'&&i.input==='text'));
});

test('opanowana fiszka też trafia do kartkówki',()=>{
 const p=emptyProgress();p.words[keyFor(m,'word','word-0')]='known';
 const plan=planCramStart(input({progress:p,cramTopicIds:['a']}));
 assert.equal(plan.kind,'open');
 if(plan.kind!=='open')return;
 assert.ok(plan.session.items.some(i=>i.id==='word-0'));
 assert.equal(plan.session.items.length,5);
});

test('start kartkówki pyta o zastąpienie trwającej sesji i nie zeruje wyboru modułu',()=>{
 const plan=planCramStart(input({cramTopicIds:['c']}));
 assert.equal(plan.kind==='open'&&plan.session.cram?.total,6);
 assert.ok(plan.kind==='open'&&plan.confirm);
});

test('kolejna runda zawiera tylko błędne fiszki i zachowuje łączną liczbę',()=>{
 const p=emptyProgress();
 const first=makeCramSession(modules,m,['a','b','c'],'text')!;
 const done=finish(p,first,3);
 assert.equal(cramFailed(done).length,3);
 assert.equal(cramMastered(done),9);
 const round=makeCramRound(modules,done,'text')!;
 assert.equal(round.cram?.round,2);assert.equal(round.cram?.total,12);
 assert.deepEqual(new Set(round.items.map(i=>i.key)),new Set(cramFailed(done).map(i=>i.key)));
 assert.equal(round.items.length,3);
});

test('rundy trwają, aż jedna przejdzie bez błędów; wtedy nie ma następnej',()=>{
 const p=emptyProgress();
 const r1=finish(p,makeCramSession(modules,m,['a','c'],'text')!,2);
 const r2=finish(p,makeCramRound(modules,r1,'text')!,1);
 assert.equal(r2.cram?.round,2);assert.equal(cramMastered(r2),10);
 const r3=finish(p,makeCramRound(modules,r2,'text')!,0);
 assert.equal(r3.cram?.round,3);assert.equal(r3.items.length,1);
 assert.equal(cramMastered(r3),11);
 assert.equal(makeCramRound(modules,r3,'text'),null);
});

test('runda nie zaczyna się tą fiszką, którą skończyła poprzednia',()=>{
 for(let i=0;i<60;i++){
  const p=emptyProgress();
  const done=finish(p,makeCramSession(modules,m,['a','b','c'],'text')!,4);
  const last=done.items.filter(item=>done.repeatKeys.includes(item.key)).at(-1)!.key;
  assert.notEqual(makeCramRound(modules,done,'text')!.items[0].key,last);
 }
});

test('plan kolejnej rundy działa tylko dla zakończonej kartkówki z błędami',()=>{
 const p=emptyProgress();
 const done=finish(p,makeCramSession(modules,m,['a'],'text')!,2);
 const plan=planCramRound(input({lastSession:done}));
 assert.equal(plan.kind==='open'&&plan.session.cram?.round,2);
 assert.equal(plan.kind==='open'&&plan.resetRewards,false);
 const plain=makeCramSession(modules,m,['a'],'text')!;delete plain.cram;
 assert.equal(planCramRound(input({lastSession:plain})).kind,'ignore');
 assert.equal(planCramRound(input()).kind,'ignore');
 const perfect=finish(emptyProgress(),makeCramSession(modules,m,['a'],'text')!,0);
 assert.equal(planCramRound(input({lastSession:perfect})).kind,'notice');
});

test('kartkówka nie zmienia modułu ani postępów przy planowaniu',()=>{
 const before=structuredClone(input({cramTopicIds:['a','b']}));
 planCramStart(input({cramTopicIds:['a','b']}));
 assert.deepEqual(input({cramTopicIds:['a','b']}),before);
});

test('opis tematów w module jest sprawdzany',()=>{
 const check=(topics:unknown)=>validateModules([{...m,wordTopics:topics}]);
 assert.doesNotThrow(()=>check(wordTopics));
 assert.throws(()=>check([{id:'a',title:'A',wordIds:['brak']}]),/tematy fiszek/);
 assert.throws(()=>check([{id:'a',title:'A',wordIds:[]}]),/tematy fiszek/);
 assert.throws(()=>check([{id:'A b',title:'A',wordIds:['word-0']}]),/tematy fiszek/);
 assert.throws(()=>check([{id:'a',title:'',wordIds:['word-0']}]),/tematy fiszek/);
 assert.throws(()=>check([{id:'a',title:'A',wordIds:['word-0','word-0']}]),/tematy fiszek/);
 assert.throws(()=>check([wordTopics[0],wordTopics[0]]),/tematy fiszek/);
 assert.throws(()=>check('nie lista'),/tematy fiszek/);
});

test('zapis: pole cram jest opcjonalne, a poprawne i błędne wartości są rozpoznawane',()=>{
 const s=makeCramSession(modules,m,['a','b'],'text')!;
 assert.equal(validSession(s,false),true);
 const old=structuredClone(s);delete old.cram;
 assert.equal(validSession(old,false),true,'sesja bez pola działa jak dotąd');
 assert.equal(validSession(JSON.parse(JSON.stringify(s)),false),true,'eksport → import');
 for(const bad of [{round:0,total:6},{round:1.5,total:6},{round:1,total:5},{round:1,total:1001},{round:'1',total:6},{total:6},'x',null]){
  assert.equal(validSession({...s,cram:bad},false),false,JSON.stringify(bad));
 }
 assert.equal(validSession({...s,mode:'quiz'},false),false);
 assert.equal(validSession({...s,scope:{kind:'course',courseId:'x'}},false),false);
});

// Treść modułu 3: układ Wordlist ze s. 47 podręcznika (kartkówka z lekcji 3.1, 3.3 i 3.5).
const technology=moduleById(library,'unit-3-technology');
const lesson=(id:string)=>technology.wordTopics!.find(t=>t.lesson===id)!;

test('Technology: tematy mają numery lekcji z Wordlist i zawierają sześć lekcji',()=>{
 assert.deepEqual(technology.wordTopics!.map(t=>t.lesson),['3.1','3.2','3.3','3.4','3.5','3.6']);
 assert.equal(lesson('3.1').title,'Technologia, używanie technologii');
 assert.equal(lesson('3.3').title,'Uczucia');
 assert.equal(lesson('3.5').title,'Konstrukcje przymiotnikowe');
});

test('Technology: lekcja 3.5 to konstrukcje przymiotnikowe i słownictwo z czytanki, bez haseł z innych lekcji',()=>{
 const ids=cramWords(technology,[lesson('3.5').id]).map(w=>w.id);
 for(const id of ['good-at','interested-in','scared-of','rocket','be-sick','simulator','spider'])assert.ok(ids.includes(id),id);
 for(const id of ['camera','angry','between','also'])assert.ok(!ids.includes(id),id);
});

test('Technology: lekcje 3.1, 3.3 i 3.5 razem dają zestaw bez duplikatów, a `interested in` jest też w 3.2',()=>{
 const chosen=['3.1','3.3','3.5'].map(l=>lesson(l).id);
 const words=cramWords(technology,chosen);
 assert.equal(new Set(words.map(w=>w.id)).size,words.length);
 assert.equal(words.length,lesson('3.1').wordIds.length+lesson('3.3').wordIds.length+lesson('3.5').wordIds.length);
 const both=cramWords(technology,[lesson('3.2').id,lesson('3.5').id]).map(w=>w.id);
 assert.equal(both.filter(id=>id==='interested-in').length,1);
 assert.equal(both.length,lesson('3.2').wordIds.length+lesson('3.5').wordIds.length-1);
 assert.ok(lesson('3.2').wordIds.includes('interested-in'));
});

test('Technology: `mobile` z lekcji 3.4 to istniejące hasło `mobile phone`',()=>{
 assert.ok(lesson('3.4').wordIds.includes('mobile-phone'));
});

// Ramka na końcu mapy: tylko moduł z tematami i tylko ostatnia mapa modułu.
test('ramka kartkówki na mapie: moduł z tematami i ostatnia mapa modułu',()=>{
 assert.equal(cramFrameShown(m,true),true);
 assert.equal(cramFrameShown(m,false),false);
 assert.equal(cramFrameShown({...m,wordTopics:undefined},true),false);
 assert.equal(cramFrameShown({...m,wordTopics:[]},true),false);
 assert.equal(cramFrameShown(undefined,true),false);
});

test('planer startu używa wybranego sposobu kartkówki, a bez wyboru dotychczasowego trybu odpowiedzi',()=>{
 const pairs=planCramStart(input({cramTopicIds:['a'],cramMethod:'pairs'}));
 assert.equal(pairs.kind==='open'&&pairs.session.cram?.method,'pairs');
 const text=planCramStart(input({cramTopicIds:['a'],cramMethod:'text',answerMode:'choice'}));
 assert.ok(text.kind==='open'&&text.session.items.every(i=>i.input==='text'));
 const legacy=planCramStart(input({cramTopicIds:['a'],answerMode:'choice'}));
 assert.ok(legacy.kind==='open'&&legacy.session.items.every(i=>i.input==='choice'));
});

test('planer rundy błędów trzyma sposób poprzedniej rundy, nie bieżący wybór na ekranie',()=>{
 const p=emptyProgress(),first=makeCramSession(modules,m,['a'],'pairs')!;
 const done=finish(p,first,2);
 const plan=planCramRound(input({lastSession:done,cramMethod:'text',answerMode:'text'}));
 assert.ok(plan.kind==='open'&&plan.session.cram?.method==='pairs'&&plan.session.items.every(i=>i.input==='choice'));
 const typed=finish(emptyProgress(),makeCramSession(modules,m,['a'],'text')!,2);
 const again=planCramRound(input({lastSession:typed,cramMethod:'pairs'}));
 assert.ok(again.kind==='open'&&again.session.cram?.method===undefined&&again.session.items.every(i=>i.input==='text'));
});
