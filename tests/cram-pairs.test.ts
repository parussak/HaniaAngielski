// D-83: „Dobieram w pary” w kartkówce — plansze po 2–3 pary, duplikaty tłumaczeń, rundy błędów i zapis.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {engineModule} from './fixtures/engine.ts';
import {emptyProgress,type Item,type Module,type Progress,type Session} from '../src/learning/model.ts';
import {cramFailed,cramMastered,makeCramRound,makeCramSession} from '../src/learning/cram.ts';
import {answerOnBoard,boardItems,closeBoard} from '../src/learning/boards.ts';
import {next,recordAnswer} from '../src/learning/session.ts';
import {questionFor} from '../src/learning/questions.ts';
import {vocabularyFullAnswer} from '../src/learning/vocabulary-answer.ts';
import {validSession} from '../src/learning/backup-validation/session.ts';

/** Moduł z tematami `n1`…`n12`: temat `nK` zawiera K pierwszych haseł. */
function moduleWith(change:(m:Module)=>void=()=>{}):Module{
 const m=engineModule();
 change(m);
 m.wordTopics=Array.from({length:12},(_,i)=>({id:`n${i+1}`,title:`T${i+1}`,wordIds:m.words.slice(0,i+1).map(w=>w.id)}));
 return m;
}
const start=(m:Module,n:number,method:'pairs'|'text'|'choice'='pairs')=>makeCramSession([m],m,[`n${n}`],method)!;
/** Rozmiary plansz w kolejności sesji; hasło bez planszy to rozmiar 1. */
function sizes(s:Session):number[]{
 const result:number[]=[];
 for(let i=0;i<s.items.length;){
  const group=s.items[i].pairGroup,size=group?s.items.filter(x=>x.pairGroup===group).length:1;
  result.push(size);i+=size;
 }
 return result;
}
const back=(m:Module,item:Item)=>m.words.find(w=>w.id===item.id)!.back;

test('pary: każde hasło raz, plansze po 2–3 pary w ciągu, ostatnia nigdy nie ma jednej pary',()=>{
 const m=moduleWith();
 for(let n=2;n<=12;n++){
  const s=start(m,n);
  assert.equal(s.items.length,n);assert.equal(new Set(s.items.map(i=>i.id)).size,n);
  assert.deepEqual(s.cram,{round:1,total:n,method:'pairs'});
  const result=sizes(s);
  assert.equal(result.reduce((a,b)=>a+b,0),n);
  assert.ok(result.every(size=>size===2||size===3),`n=${n}: ${result}`);
  for(const item of s.items){assert.equal(item.input,'choice');assert.ok(item.pairGroup);}
  for(const group of new Set(s.items.map(i=>i.pairGroup)))assert.ok(s.items.find(i=>i.key===group&&i.pairGroup===group),'klucz grupy to pierwszy element');
  assert.equal(validSession(JSON.parse(JSON.stringify(s)),false),true,`n=${n}`);
 }
 assert.deepEqual(sizes(start(m,4)),[2,2]);
 assert.deepEqual(sizes(start(m,7)).sort(),[2,2,3]);
});

test('pary: jedno hasło to zwykła fiszka z wyborem, bez planszy',()=>{
 const m=moduleWith(),s=start(m,1);
 assert.equal(s.items.length,1);assert.equal(s.items[0].pairGroup,undefined);assert.equal(s.items[0].input,'choice');
 assert.equal(validSession(JSON.parse(JSON.stringify(s)),false),true);
});

test('pary: hasła z takim samym tłumaczeniem nigdy nie trafiają na jedną planszę',()=>{
 const m=moduleWith(m=>{m.words[1].back=m.words[0].back;m.words[3].back=m.words[0].back;});
 for(let run=0;run<30;run++){
  const s=start(m,8);
  for(const group of new Set(s.items.map(i=>i.pairGroup))){
   const backs=s.items.filter(i=>i.pairGroup===group).map(i=>back(m,i));
   assert.equal(new Set(backs).size,backs.length,backs.join(' | '));
  }
  assert.equal(new Set(s.items.map(i=>i.id)).size,8);
 }
});

test('pary: gdy nie da się ułożyć planszy, hasło zostaje zwykłą fiszką z wyborem',()=>{
 const m=moduleWith(m=>{for(const w of m.words.slice(0,3))w.back='same';});
 const s=start(m,3);
 assert.equal(s.items.length,3);assert.ok(s.items.every(i=>i.pairGroup===undefined&&i.input==='choice'));
 // Trzy takie same i dwa różne: powstaje plansza z dwóch różnych, a pozostałe są pojedyncze lub w innych planszach.
 const mixed=start(m,5);
 for(const group of new Set(mixed.items.flatMap(i=>i.pairGroup?[i.pairGroup]:[]))){
  const backs=mixed.items.filter(i=>i.pairGroup===group).map(i=>back(m,i));
  assert.equal(new Set(backs).size,backs.length);
 }
 assert.equal(new Set(mixed.items.map(i=>i.id)).size,5);
});

/** Gra planszami: klucze z `wrong` odpowiadają błędnie. Zwraca zakończoną sesję. */
function play(m:Module,session:Session,wrong:Set<string>):Session{
 const p:Progress=emptyProgress();p.active=session;
 while(p.active){
  const s=p.active;
  if(s.items[s.index].pairGroup){
   for(const item of boardItems(s).map(i=>({...i}))){
    answerOnBoard(p,[m],[],item.key,wrong.has(item.key)?'zzz':vocabularyFullAnswer(questionFor([m],item)));
   }
   closeBoard(p,[m],[]);
  }else{
   const q=questionFor([m],s.items[s.index]);
   recordAnswer(p,q,wrong.has(s.items[s.index].key)?'zzz':q.answers[0]);
  }
  if(p.active&&p.active.phase==='feedback')next(p);
 }
 return p.sessions.at(-1)!;
}

test('pary: runda błędów zawiera tylko błędnie dobrane hasła i zachowuje sposób; licznik obejmuje cały zestaw',()=>{
 const m=moduleWith(),first=start(m,7);
 const wrongKeys=new Set([first.items[0].key,first.items[4].key]);
 const done=play(m,first,wrongKeys);
 assert.deepEqual(new Set(cramFailed(done).map(i=>i.key)),wrongKeys);
 assert.equal(cramMastered(done),5);
 const round=makeCramRound([m],done,'text')!;
 assert.deepEqual(new Set(round.items.map(i=>i.key)),wrongKeys);
 assert.deepEqual(round.cram,{round:2,total:7,method:'pairs'});
 assert.equal(round.answerMode,'choice');
 assert.ok(round.items.every(i=>i.input==='choice'));
 assert.deepEqual(sizes(round),[2]);
 assert.equal(validSession(JSON.parse(JSON.stringify(round)),false),true);
 const clean=play(m,round,new Set());
 assert.equal(cramFailed(clean).length,0);assert.equal(makeCramRound([m],clean,'text'),null);
});

test('pary: runda z jednym błędnym hasłem to zwykła fiszka z wyborem, a metoda zostaje',()=>{
 const m=moduleWith(),first=start(m,3);
 const done=play(m,first,new Set([first.items[1].key]));
 const round=makeCramRound([m],done,'text')!;
 assert.equal(round.items.length,1);assert.equal(round.items[0].pairGroup,undefined);assert.equal(round.cram?.method,'pairs');
});

test('„Wpisuję ręcznie” zawsze wpisuje, a „Wybieram odpowiedź” zawsze wybiera',()=>{
 // Podpowiedź z alternatywami wymusza wybór w innych miejscach (`requiresChoice`), ale nie w kartkówce.
 const m=moduleWith(m=>{m.words[0].front='Wybierz (a / b)';});
 assert.ok(start(m,5,'text').items.every(i=>i.input==='text'));
 assert.ok(start(m,5,'choice').items.every(i=>i.input==='choice'));
 assert.equal(start(m,5,'text').cram?.method,undefined);
});

test('kopia: pole method przyjmuje tylko „pairs”; sesja bez pola działa jak dotąd',()=>{
 const m=moduleWith(),s=JSON.parse(JSON.stringify(start(m,5,'text')));
 assert.equal(validSession(s,false),true);
 const pairs=JSON.parse(JSON.stringify(start(m,5)));
 assert.equal(validSession(pairs,false),true);
 for(const bad of ['text','',1,null,true])assert.equal(validSession({...pairs,cram:{...pairs.cram,method:bad}},false),false,JSON.stringify(bad));
 // Pary w sesji bez znacznika kartkówki ani z innym trybem nie zmieniają się: znacznik wymaga `cram`.
 assert.equal(validSession({...pairs,cram:undefined},false),true);
});
