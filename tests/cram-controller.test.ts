// D-82: kontroler „Fiszek na kartkówkę” — wybór tematów, start i kolejna runda z atrapą portów.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {AppState} from '../src/app/state.ts';
import {createLearningController} from '../src/controllers/learning.ts';
import {emptyProgress,type Progress} from '../src/learning/model.ts';
import {makeSession,next,recordAnswer} from '../src/learning/session.ts';
import {questionFor} from '../src/learning/questions.ts';
import {engineModule} from './fixtures/engine.ts';
import {courseFixture} from './fixtures/course-materials.ts';

function setup(confirm:(message:string)=>boolean=()=>true,topics=true){
 const state=new AppState(),course=courseFixture().courses[0],module=engineModule('cram-unit',course.id);
 module.wordTopics=topics?[{id:'a',title:'Pierwszy',lesson:'1.1',wordIds:['word-0','word-1','word-2']},{id:'b',title:'Drugi',wordIds:['word-2','word-3']}]:undefined;
 state.modules=[module];state.selected=module;course.moduleIds=[module.id];state.courses=[course];state.selectedCourseId=course.id;state.screen='setup';
 let saves=0;
 const controller=createLearningController(state,{
  courses:{select:async()=>false,restore:async()=>{},followSession:async()=>{}},scheduleReviewMigration:()=>{},reload:()=>{},confirm,
  mutate:async(change:(p:Progress)=>void)=>{const draft=structuredClone(state.progress);change(draft);state.progress=draft;saves++;},
 });
 return {state,controller,saves:()=>saves};
}

test('moduł bez tematów nie otwiera ekranu kartkówki',async()=>{
 const f=setup(()=>true,false);
 await f.controller.handleAction('cram-open');
 assert.equal(f.state.screen,'setup');
});

test('wejście czyści wybór, a temat można zaznaczyć i odznaczyć; nieznany temat jest ignorowany',async()=>{
 const f=setup();f.state.cramTopicIds=['stary'];
 await f.controller.handleAction('cram-open');
 assert.equal(f.state.screen,'cram');assert.deepEqual(f.state.cramTopicIds,[]);
 await f.controller.handleAction('cram-toggle',{id:'a'});await f.controller.handleAction('cram-toggle',{id:'b'});
 assert.deepEqual(f.state.cramTopicIds,['a','b']);
 await f.controller.handleAction('cram-toggle',{id:'a'});
 assert.deepEqual(f.state.cramTopicIds,['b']);
 await f.controller.handleAction('cram-toggle',{id:'brak'});
 assert.deepEqual(f.state.cramTopicIds,['b']);
});

test('start bez zaznaczonych tematów nie tworzy sesji ani zapisu',async()=>{
 const f=setup();await f.controller.handleAction('cram-open');
 await f.controller.handleAction('cram-start');
 assert.equal(f.state.progress.active,null);assert.equal(f.saves(),0);assert.equal(f.state.screen,'cram');
 assert.match(f.state.notice,/co najmniej jeden temat/);
});

test('start zapisuje jedną sesję ze wszystkimi hasłami bez duplikatów i otwiera ekran nauki',async()=>{
 const f=setup();await f.controller.handleAction('cram-open');
 await f.controller.handleAction('cram-toggle',{id:'a'});await f.controller.handleAction('cram-toggle',{id:'b'});
 await f.controller.handleAction('cram-start');
 const s=f.state.progress.active!;
 assert.equal(f.saves(),1);assert.equal(f.state.screen,'study');
 assert.deepEqual(s.cram,{round:1,total:4});assert.equal(s.items.length,4);
});

test('start pyta o zastąpienie trwającej sesji: odmowa niczego nie zmienia, zgoda ją zastępuje',async()=>{
 for(const agree of [false,true]){
  const messages:string[]=[];
  const f=setup(m=>{messages.push(m);return agree;});
  f.state.progress.active=makeSession(f.state.modules,f.state.selected,'quiz','text',false,f.state.progress);
  await f.controller.handleAction('cram-open');await f.controller.handleAction('cram-toggle',{id:'a'});
  const before=structuredClone(f.state.progress);
  await f.controller.handleAction('cram-start');
  assert.deepEqual(messages,['Nowa sesja zastąpi niedokończoną sesję. Zakończone wyniki pozostaną zachowane. Kontynuować?']);
  if(agree){assert.ok(f.state.progress.active?.cram);assert.equal(f.state.screen,'study');}
  else{assert.deepEqual(f.state.progress,before);assert.equal(f.saves(),0);assert.equal(f.state.screen,'cram');}
 }
});

test('kolejna runda zaczyna się z podsumowania i zawiera tylko błędne fiszki',async()=>{
 const f=setup();await f.controller.handleAction('cram-open');await f.controller.handleAction('cram-toggle',{id:'a'});
 await f.controller.handleAction('cram-start');
 const p=structuredClone(f.state.progress);
 for(let i=0;i<3;i++){const q=questionFor(f.state.modules,p.active!.items[p.active!.index]);recordAnswer(p,q,i===0?'źle':q.answers[0]);next(p);}
 f.state.progress=p;f.state.lastSession=p.sessions.at(-1)!;f.state.screen='summary';
 await f.controller.handleAction('cram-round');
 const s=f.state.progress.active!;
 assert.equal(f.state.screen,'study');assert.deepEqual(s.cram,{round:2,total:3});assert.equal(s.items.length,1);
 assert.equal(s.items[0].key,f.state.lastSession.repeatKeys[0]);
});
