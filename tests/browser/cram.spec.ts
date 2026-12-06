import {test,expect,type Page} from '@playwright/test';
import {modules} from '../materials.ts';
import {resumeStudy} from './helpers.ts';
import {questionFor} from '../../src/learning/questions.ts';
import {keyFor} from '../../src/learning/model.ts';
import {vocabularyFullAnswer} from '../../src/learning/vocabulary-answer.ts';

// D-82: „Naucz się na kartkówkę” na telefonie, na prawdziwym module Technology for all (pełny katalog).
test.use({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const technology=modules.find(m=>m.id==='unit-3-technology')!;
const topic=(lesson:string)=>technology.wordTopics!.find(t=>t.lesson===lesson)!;

async function openCram(page:Page){
  await page.goto('./');
  await page.getByRole('button',{name:/Przejdź do modułów/}).tap();
  await page.getByRole('button',{name:'Otwórz moduł Technology for all'}).tap();
  await page.getByRole('button',{name:'Naucz się na kartkówkę →'}).tap();
  await expect(page.getByRole('heading',{name:'Naucz się na kartkówkę',exact:true})).toBeVisible();
}
/** Wpisuje odpowiedź na bieżącą fiszkę; `wrong` wpisuje błędną i przechodzi dalej bez poprawki. */
async function answer(page:Page,wrong=false){
  const front=await page.locator('.question').innerText();
  const word=technology.words.find(w=>w.front===front)!;
  // Część haseł wymaga wyboru zamiast wpisywania (jak w zwykłych fiszkach).
  const full=vocabularyFullAnswer(questionFor(modules,{key:keyFor(technology,'word',word.id),moduleId:technology.id,version:word.rev??1,type:'word',id:word.id,input:'choice'}));
  if(await page.getByRole('textbox').isVisible()){
    await page.getByRole('textbox').fill(wrong?'zzz':word.back);await page.getByRole('button',{name:/Sprawdź/}).tap();
  }else if(wrong)await page.locator('.option').filter({hasNotText:word.back}).first().tap();
  else await page.getByRole('button',{name:full,exact:true}).tap();
  await page.getByRole('button',{name:'Dalej',exact:false}).tap();
  await expect(page.locator('#app')).toHaveAttribute('aria-busy','false');
}

test('telefon: pusty wybór nie startuje, jeden temat, kilka tematów bez duplikatów i podgląd haseł',async({page})=>{
  await openCram(page);
  const start=page.getByRole('button',{name:'Zaczynam →'});
  await expect(start).toBeDisabled();
  for(const lesson of ['3.1','3.2','3.3','3.4','3.5','3.6'])await expect(page.getByRole('button',{name:new RegExp(`^${lesson.replace('.','\\.')} — `)})).toBeVisible();
  await page.getByRole('button',{name:/^3\.5 — Konstrukcje przymiotnikowe/}).tap();
  await expect(page.getByRole('button',{name:/^3\.5 — /})).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('.cram-count')).toContainText(new RegExp(`^${topic('3.5').wordIds.length} fisz(ka|ki|ek)`));
  await page.getByText(/Zobacz wszystkie hasła/).tap();
  await expect(page.locator('.cram-words li')).toHaveCount(topic('3.5').wordIds.length);
  await expect(page.locator('.cram-words')).toContainText('rocket');
  await expect(page.locator('.cram-words')).not.toContainText('camera');
  await page.getByRole('button',{name:/^3\.1 — /}).tap();await page.getByRole('button',{name:/^3\.3 — /}).tap();
  const all=new Set([...topic('3.1').wordIds,...topic('3.3').wordIds,...topic('3.5').wordIds]).size;
  await expect(page.locator('.cram-count')).toContainText(new RegExp(`^${all} fisz(ka|ki|ek)`));
  await expect(page.locator('.cram-words li')).toHaveCount(all);
  // `interested in` jest też w 3.2: zaznaczenie 3.2 i 3.5 nie dubluje tego hasła.
  await page.getByRole('button',{name:/^3\.1 — /}).tap();await page.getByRole('button',{name:/^3\.3 — /}).tap();
  await page.getByRole('button',{name:/^3\.2 — /}).tap();
  await expect(page.locator('.cram-words li').filter({hasText:'interested in'})).toHaveCount(1);
  await page.getByRole('button',{name:/^3\.5 — /}).tap();await page.getByRole('button',{name:/^3\.2 — /}).tap();
  await expect(start).toBeDisabled();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  await page.screenshot({path:'test-results/cram-select-mobile.png',fullPage:true});
});

test('telefon: wpisywanie, runda 1 z całym zestawem, wznowienie, runda błędnych i koniec',async({page})=>{
  test.setTimeout(120000);
  const total=topic('3.5').wordIds.length;
  await openCram(page);
  await page.getByRole('button',{name:/^3\.5 — /}).tap();
  await page.getByText('Wpisuję ręcznie').tap();
  await page.getByRole('button',{name:'Zaczynam →'}).tap();
  await expect(page.locator('.cram-status')).toHaveText(`Runda 1 · fiszka 1 z ${total} · opanowane 0 z ${total}`);
  await expect(page.getByRole('textbox')).toBeVisible();
  await answer(page,true);
  await expect(page.locator('.cram-status')).toContainText(`fiszka 2 z ${total}`);
  await page.reload();await resumeStudy(page);
  await expect(page.locator('.cram-status')).toContainText(`Runda 1 · fiszka 2 z ${total}`);
  for(let i=1;i<total;i++)await answer(page);
  await expect(page.locator('.cram-summary')).toContainText(`Runda 1 · opanowane ${total-1} z ${total}`);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  await page.screenshot({path:'test-results/cram-summary-mobile.png',fullPage:true});
  await page.getByRole('button',{name:'Powtórz błędne (1)'}).tap();
  await expect(page.locator('.cram-status')).toHaveText(`Runda 2 · fiszka 1 z 1 · opanowane ${total-1} z ${total}`);
  await answer(page);
  await expect(page.locator('.cram-summary')).toContainText(`Runda 2 · opanowane ${total} z ${total}`);
  await expect(page.locator('.cram-summary')).toContainText('Wszystkie fiszki są opanowane');
  await expect(page.getByRole('button',{name:/Powtórz błędne/})).toHaveCount(0);
});

async function openTechnologyMap(page:Page){
  await page.goto('./');
  if(!await page.getByRole('button',{name:/Wybierz przygodę/}).count())await page.getByRole('button',{name:'Moja nauka',exact:true}).tap();
  await page.getByRole('button',{name:/Wybierz przygodę/}).tap();
  await page.getByRole('button',{name:'Otwórz mapę Technology for all',exact:true}).tap();
  await expect(page.locator('.journey-stage').first()).toBeVisible();
}

test('telefon: ramka na dole mapy otwiera tematy kartkówki przed ukończeniem mapy i wraca na mapę',async({page})=>{
  await openTechnologyMap(page);
  const frame=page.locator('.cat-invitation-cram');
  await frame.scrollIntoViewIfNeeded();
  await expect(frame.getByRole('heading',{name:'Naucz się na kartkówkę'})).toBeVisible();
  await expect(frame).toContainText('Wybierz tematy z kartkówki i poćwicz słówka.');
  await expect(frame.locator('[data-cat="albert"][data-mood="teacher"]')).toHaveCount(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  await page.screenshot({path:'test-results/cram-map-frame-mobile.png',fullPage:true});
  await frame.getByRole('button',{name:/Wybierz tematy/}).tap();
  await expect(page.getByRole('heading',{name:'Naucz się na kartkówkę',exact:true})).toBeVisible();
  for(const lesson of ['3.1','3.3','3.5'])await expect(page.getByRole('button',{name:new RegExp(`^${lesson.replace('.','\.')} — `)})).toBeVisible();
  await page.getByRole('button',{name:'← Mapa'}).tap();
  await expect(page.locator('.cat-invitation-cram')).toBeVisible();
});

test('telefon: dobieranie w pary — plansze po 2–3, licznik całego zestawu i runda błędów w parach',async({page})=>{
  test.setTimeout(120000);
  await openCram(page);
  await expect(page.locator('.segmented label span')).toHaveText(['Wpisuję ręcznie','Wybieram odpowiedź','Dobieram w pary']);
  const total=topic('3.3').wordIds.length;
  await page.getByRole('button',{name:/^3\.3 — /}).tap();
  await page.getByText('Dobieram w pary').tap();
  await page.getByRole('button',{name:'Zaczynam →'}).tap();
  await expect(page.locator('.cram-status')).toHaveText(`Runda 1 · fiszka 1 z ${total} · opanowane 0 z ${total}`);
  let boards=0,wrongOnce=false;
  while(!await page.locator('.cram-summary').count()){
    const sources=await page.locator('.pair-source').count();
    expect(sources).toBeGreaterThanOrEqual(2);expect(sources).toBeLessThanOrEqual(3);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
    if(!boards)await page.screenshot({path:'test-results/cram-pairs-mobile.png',fullPage:true});
    for(let i=0;i<sources;i++){
      const source=page.locator('.pair-source:not(:disabled):not(.pair-correct)').first(),prompt=(await source.innerText()).trim();
      const word=technology.words.find(w=>w.front===prompt)!;
      const full=vocabularyFullAnswer(questionFor(modules,{key:keyFor(technology,'word',word.id),moduleId:technology.id,version:word.rev??1,type:'word',id:word.id,input:'choice'}));
      await source.tap();
      if(!wrongOnce&&i===0){wrongOnce=true;await page.locator('.pair-target:not(:disabled)').filter({hasNotText:full}).first().tap();await page.locator('.board-retry').first().tap();await page.locator('.pair-source[aria-pressed="true"]').first().waitFor();}
      await page.getByRole('button',{name:full,exact:true}).tap();
      await expect(page.locator('#app')).toHaveAttribute('aria-busy','false');
    }
    await page.getByRole('button',{name:/Dalej/}).tap();await expect(page.locator('#app')).toHaveAttribute('aria-busy','false');
    boards++;
  }
  expect(boards).toBeGreaterThanOrEqual(Math.ceil(total/3));
  await expect(page.locator('.cram-summary')).toContainText(`Runda 1 · opanowane ${total-1} z ${total}`);
  await page.getByRole('button',{name:'Powtórz błędne (1)'}).tap();
  await expect(page.locator('.cram-status')).toHaveText(`Runda 2 · fiszka 1 z 1 · opanowane ${total-1} z ${total}`);
  await expect(page.locator('.option').first()).toBeVisible();
  await expect(page.getByRole('textbox')).toHaveCount(0);
});
