
const {chromium}=require('playwright-core');
const fs=require('node:fs');const path=require('node:path');const assert=require('node:assert/strict');
const BASE='http://127.0.0.1:8000/the-alert-room/';const OUT=path.join(__dirname,'../visual-qa');
fs.mkdirSync(OUT,{recursive:true});
async function fillEventEvidence(page,ids,decision){
 const values=await page.evaluate(ids=>{
   const c=window.AR_CASES.find(x=>x.id==='AR-3002'),a=c.transactions.filter(t=>t.scope==='alert');
   return {claims:c.transactions.filter(t=>ids.includes(t.id)).map(t=>[t.id,t.date,t.amount,t.direction].join(' | ')).join('\n'),sourceRefs:c.documents.map(x=>x.id).join(' '),group0:String(a.filter(t=>t.note==='Ticket order').reduce((n,t)=>n+t.amount,0)),group1:String(a.filter(t=>t.direction==='Debit').reduce((n,t)=>n+t.amount,0))};
 },ids);
 for(const [key,value] of Object.entries(values))await page.locator('[data-case-field="'+key+'"]').fill(value);
 await page.locator('[data-case-field="assessment"]').selectOption('reconciled');
 await page.locator('[data-case-field="gap"]').selectOption('verification');
 await page.locator('[data-case-field="nextAction"]').selectOption(decision);
 await page.locator('[data-case-field="rationale"]').fill('The supplied ticket and expense records reconcile the ledger entries '+ids.join(', ')+'; the event explanation is supported, although independent verification is still a limitation.');
 await page.locator('[data-case-field="rfi"]').fill('Confirm the event register and venue invoice independently and reassess any discrepancies.');
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox']});const errors=[];
 const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push('PAGE: '+e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push('CONSOLE: '+m.text())});
 try{
  await page.goto(BASE+'#home',{waitUntil:'networkidle'});
  const film=page.locator('#ar-opening-video');
  await film.waitFor();
  await page.waitForFunction(()=>{const v=document.querySelector('#ar-opening-video');return v?.readyState>=2&&!v.paused&&v.currentTime>.15});
  const media=await film.evaluate(v=>({width:v.videoWidth,height:v.videoHeight,duration:v.duration,muted:v.muted,inline:v.playsInline,current:v.currentTime}));
  assert.equal(media.width,1280);assert.equal(media.height,720);
  assert.ok(Math.abs(media.duration-12)<.2,'Actual original twelve-second MP4');
  assert.ok(media.muted&&media.inline,'Autoplay is silent and inline');
  await page.waitForFunction(old=>document.querySelector('#ar-opening-video').currentTime>old+.2,media.current);
  assert.equal(await page.locator('#view h1').count(),1);
  assert.match((await page.locator('#home-title').innerText()).replace(/\s+/g,' '),/Follow the money\./i);
  assert.equal(await page.locator('.resource-links a').count(),3);
  assert.equal(await page.locator('.case-grid article').count(),3);
  const geometry=await page.evaluate(()=>{const f=document.querySelector('.ar-film-screen').getBoundingClientRect(),a=document.querySelector('.ar-premiere-primary').getBoundingClientRect();return {w:f.width,h:f.height,ctaTop:a.top,ctaBottom:a.bottom,vh:innerHeight,sw:document.documentElement.scrollWidth,vw:innerWidth};});
  assert.ok(Math.abs(geometry.w/geometry.h-16/9)<.05,'Original film aspect ratio retained');
  assert.ok(geometry.ctaTop>=0&&geometry.ctaBottom<geometry.vh,'Investigation CTA available while film plays');
  assert.ok(geometry.sw<=geometry.vw+2,'No desktop overflow');
  const aligned=await page.evaluate(()=>{const rect=s=>document.querySelector(s).getBoundingClientRect(),mid=r=>r.left+r.width/2;return {heading:mid(rect('#home-title')),film:mid(rect('.ar-film-screen')),buttons:mid(rect('.ar-premiere-actions')),screen:innerWidth/2,copy:getComputedStyle(document.querySelector('#home-title')).textAlign,palette:['#ar-film-home','.ar-premiere-path','.ar-premiere-cases','#about','#contact'].map(s=>getComputedStyle(document.querySelector(s)).backgroundColor)};});
  assert.equal(aligned.copy,'center');for(const x of [aligned.heading,aligned.film,aligned.buttons])assert.ok(Math.abs(x-aligned.screen)<3,'Homepage composition must be centered');
  assert.ok(aligned.palette.every(x=>x==='rgb(16, 16, 16)'),JSON.stringify(aligned.palette));

  await page.screenshot({path:path.join(OUT,'00-opening-desktop.jpg'),type:'jpeg',quality:85,fullPage:false,animations:'allow'});
  await page.locator('.ar-film-play').click();
  await page.waitForFunction(()=>document.querySelector('#ar-opening-video').paused);
  const paused=await film.evaluate(v=>v.currentTime);
  await page.waitForTimeout(500);assert.equal(await film.evaluate(v=>v.currentTime),paused,'Pause holds frame');
  await page.locator('.ar-film-seek').evaluate(el=>{el.value='5';el.dispatchEvent(new Event('input',{bubbles:true}));});
  await page.waitForFunction(()=>Math.abs(document.querySelector('#ar-opening-video').currentTime-5)<.2);
  await page.locator('[data-film-chapter="2"]').click();
  await page.waitForFunction(()=>Math.abs(document.querySelector('#ar-opening-video').currentTime-8)<.2);
  assert.equal(await page.locator('[data-film-chapter="2"]').getAttribute('aria-pressed'),'true');
  await page.locator('.ar-film-play').click();
  await page.waitForFunction(()=>document.querySelector('#ar-opening-video').currentTime>8.2);
  await page.locator('.ar-film-skip').click();
  assert.equal(await film.evaluate(v=>v.paused),true);
  assert.equal(await page.locator('#home-title').evaluate(el=>el===document.activeElement),true,'Skip moves focus to heading');
  assert.ok(await page.locator('.ar-premiere-primary').isVisible());
  await page.locator('.ar-premiere-primary').click();
  await page.waitForURL(/#workspace$/);await page.waitForSelector('#queue-body');
  assert.equal(await page.locator('video').count(),0,'Leaving homepage disposes film');
  await page.goto(BASE+'#home',{waitUntil:'networkidle'});
  await page.locator('a[href="#home/about"]').first().click();
  await page.waitForURL(/#home\/about$/);
  assert.ok(await page.locator('#about').isVisible());
  // Hash navigation recreates the home template; wait for the connected styled section.
  const why=await (await page.waitForFunction(()=>{const el=document.querySelector('#about');if(!el?.isConnected||getComputedStyle(el).backgroundColor!=='rgb(16, 16, 16)')return false;return {bg:getComputedStyle(el).backgroundColor,border:getComputedStyle(el).borderTopWidth,title:el.querySelector('#about-title')?.innerText,why:el.querySelector('.ar4-kicker')?.innerText,oldSkills:el.querySelectorAll('.skills li').length,width:el.getBoundingClientRect().width};})).jsonValue();
  assert.equal(why.bg,'rgb(16, 16, 16)','Founder rationale uses the same charcoal as the homepage');
  assert.equal(why.border,'0px','Founder rationale must have no framed border');
  assert.match(why.title,/An alert doesn't/);
  assert.match(why.why,/Why I created The Alert Room/i);
  assert.equal(why.oldSkills,0,'Old skills-tag section should be removed');
  const trace=await page.locator('#about').evaluate(el=>({
    oldOrbit:el.querySelectorAll('.ar4-orbit-outer,.ar4-purpose-core').length,
    routes:el.querySelectorAll('.ar5-path-flow').length,
    risk:el.querySelectorAll('.ar5-risk-flow').length,
    packets:el.querySelectorAll('.ar5-packets animateMotion').length,
    employerNames:/Green Dot|Guidehouse|IDBank|Santander/.test(el.innerText),
    indicator:getComputedStyle(el.querySelector('.ar5-risk-flow')).animationName
  }));
  assert.equal(trace.oldOrbit,0,'Generic atom illustration must be replaced');
  assert.equal(trace.employerNames,false,'Founder section must omit employer names');
  assert.equal(trace.routes,3,'Transaction-flow paths should be visible');
  assert.equal(trace.risk,1,'Suspicious route should be highlighted');
  assert.ok(trace.packets>=4,'Native animated payment particles should be installed');
  assert.ok(trace.indicator!=='none','Suspicious-route animation should run');

  assert.ok(Math.abs(why.width-1440)<2,'Founder rationale should be edge-to-edge');
  // Route content can remount briefly after #home/about navigation.
  await page.waitForTimeout(750);
  for(let attempt=0;attempt<3;attempt++){
    try{
      await page.locator('#about').screenshot({path:path.join(OUT,'20-why-desktop.jpg'),type:'jpeg',quality:86,animations:'disabled',timeout:20000});
      break;
    }catch(e){if(attempt===2)throw e;await page.waitForTimeout(500);}
  }
  const whyMobile=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
  await whyMobile.goto(BASE+'#home/about',{waitUntil:'networkidle'});
  await whyMobile.waitForSelector('#about-title');
  const whySizes=await whyMobile.evaluate(()=>({
    content:document.documentElement.scrollWidth,screen:innerWidth,
    section:document.querySelector('#about')?.getBoundingClientRect().width
  }));
  assert.ok(whySizes.content<=whySizes.screen+1,'Founder section must not cause mobile horizontal overflow');
  assert.ok(Math.abs(whySizes.section-whySizes.screen)<2,'Founder section must be full bleed on mobile');
  const mobileTrace=await whyMobile.locator('#about').evaluate(el=>({
    employerNames:/Green Dot|Guidehouse|IDBank|Santander/.test(el.innerText),
    artWidth:el.querySelector('.ar5-trace-svg')?.getBoundingClientRect().width,
    textWidth:el.querySelector('.ar4-founder-foot')?.getBoundingClientRect().width,
  }));
  assert.equal(mobileTrace.employerNames,false,'Mobile founder credit excludes employer names');
  assert.ok(mobileTrace.artWidth>270,'Transaction-flow animation must be big enough on mobile');
  assert.ok(mobileTrace.textWidth>270,'Founder credit should be legible on mobile');

  await whyMobile.waitForTimeout(750);
  for(let attempt=0;attempt<3;attempt++){
    try{
      await whyMobile.locator('#about').screenshot({path:path.join(OUT,'21-why-mobile.jpg'),type:'jpeg',quality:85,animations:'disabled',timeout:20000});
      break;
    }catch(e){if(attempt===2)throw e;await whyMobile.waitForTimeout(500);}
  }
  await whyMobile.close();

  await page.goto(BASE+'#home',{waitUntil:'networkidle'});
  await page.evaluate(()=>window.scrollTo(0,0));
  assert.equal(await page.evaluate(()=>Math.round(window.scrollY)),0,'Home must start at the full-screen cinematic opening');
  await page.waitForSelector('#ar-film-home');
  assert.ok(await page.locator('.ar-premiere-primary').isVisible());
  await page.screenshot({path:path.join(OUT,'01-home-desktop.jpg'),type:'jpeg',quality:90,fullPage:false,animations:'disabled'});
  await page.locator('.skip').focus();await page.keyboard.press('Enter');
  assert.match(page.url(),/#home$/);assert.equal(await page.locator('#main').evaluate(el=>el===document.activeElement),true);
  // Shared product system must be installed, not just present in source.
  await page.goto(BASE+'#workspace',{waitUntil:'networkidle'});
  await page.waitForSelector('.ar-product-shell');
  const product=await page.evaluate(()=>({route:document.body.dataset.arRoute,nav:getComputedStyle(document.querySelector('.nav-shell')).backgroundColor,rail:getComputedStyle(document.querySelector('.ops-rail-link.active')).backgroundColor,card:getComputedStyle(document.querySelector('.ops-table-frame')).borderTopLeftRadius,overflow:document.documentElement.scrollWidth-innerWidth}));
  assert.equal(product.route,'workspace');assert.equal(product.nav,'rgb(16, 16, 16)');assert.equal(product.rail,'rgb(226, 248, 236)');assert.equal(product.card,'14px');assert.ok(product.overflow<=2);
  await page.goto(BASE+'#case/AR-3002/ledger',{waitUntil:'networkidle'});
  await page.waitForSelector('.ar-ledger-table');
  assert.equal(await page.locator('.ar-tx-row[data-scope="alert"]').count(),9);
  assert.equal(await page.locator('.ar-tx-row[data-scope="history"]').count(),15);
  assert.equal(await page.locator('.ar-ledger-scroll').getAttribute('tabindex'),'0');
  assert.equal(await page.locator('.ar-credit').first().evaluate(el=>getComputedStyle(el).color),'rgb(7, 93, 67)');
  assert.equal(await page.locator('.ar-debit').first().evaluate(el=>getComputedStyle(el).color),'rgb(160, 45, 56)');
  await page.goto(BASE+'#learn',{waitUntil:'networkidle'});
  await page.waitForSelector('.ar-module-track');
  assert.equal(await page.locator('.ar-module-track').count(),6);
  assert.ok(await page.locator('.ar-module-track i').first().evaluate(el=>getComputedStyle(el).backgroundColor==='rgb(7, 93, 67)'));
  assert.equal(await page.locator('.ar-level').count(),6);
  await page.goto(BASE+'#lesson/kyc-4',{waitUntil:'networkidle'});
  assert.match(await page.locator('#view').innerText(),/February 13, 2026/);
  assert.ok(await page.locator('.ar-academy-sources a').count()>=2);
  await page.goto(BASE+'#sar-lab',{waitUntil:'networkidle'});
  await page.waitForSelector('#sar-practice-form');
  assert.equal(await page.locator('input[name=ids]').count(),9);
  const lab=await page.evaluate(()=>window.AR_SAR_LAB.scenario());
  for(const [name,value] of Object.entries({subject:lab.customer,first:lab.first,last:lab.last,incoming:'1',outgoing:String(lab.outgoing),due:lab.due,narrative:'The fictional customer received third party funds including '+lab.incomingIds[0]+' and sent settlement funds including '+lab.outgoingIds[0]+'. Commercial purpose remains unresolved because supporting records are incomplete. Refer the material facts for authorized review without asserting criminal intent.'}))await page.locator('[name="'+name+'"]').fill(value);
  for(const id of lab.requiredIds)await page.locator('input[name=ids][value="'+id+'"]').check();
  for(const d of lab.documents)await page.locator('input[name=docs][value="'+d.id+'"]').check();
  await page.locator('[name=decision]').selectOption('refer');
  await page.locator('[name=followup]').selectOption('confidential');
  await page.locator('[name=attest]').check();
  await page.locator('#sar-practice-form button[type=submit]').click();
  await page.waitForSelector('#sar-result');
  assert.match(await page.locator('#sar-result').innerText(),/8 \/ 9/);
  await page.locator('[name=incoming]').fill(String(lab.incoming));
  await page.locator('[name=attest]').check();
  await page.locator('#sar-practice-form button[type=submit]').click();
  assert.match(await page.locator('#sar-result').innerText(),/9 \/ 9/);
  await page.goto(BASE+'#progress',{waitUntil:'networkidle'});
  assert.match(await page.locator('.metric').filter({hasText:'SAR / LATEST'}).innerText(),/9\/9/);
  assert.equal(await page.evaluate(()=>localStorage.getItem('tar-public-release-v2')),null);
  await page.goto(BASE+'#sar-lab',{waitUntil:'networkidle'});
  await page.screenshot({path:path.join(OUT,'22-sar-training-desktop.jpg'),type:'jpeg',quality:85,fullPage:true});
  await page.locator('[data-sar-reset]').click();
  assert.equal(await page.locator('[name=narrative]').inputValue(),'');

  const pages=[
   ['learn','.learning-grid .learning-tile',6],
   ['quiz','.quiz-card',1],
   ['course/foundations','.well',1],
   ['lesson/foundations-0','.article-body',1],
   ['progress','.console-main',1],
   ['reviewer','.console-main',1],
   ['workspace','#queue-body tr[data-open-case]',10],
   ['story','.founder-letter article',1],
   ['feedback','#feedback-form',1],
   ['analyst','#analyst-root .ag-chat',1],
   ['privacy','.wrap',1]
  ];
  for(const [route,selector,min] of pages){await page.goto(BASE+'#'+route,{waitUntil:'networkidle'});await page.waitForSelector(selector,{timeout:12000});const n=await page.locator(selector).count();assert.ok(n>=min,route+': expected '+min+', found '+n);if(await page.locator('.inner-hero').count()){const nav=await page.locator('.nav-shell').evaluate(el=>({bg:getComputedStyle(el).backgroundColor,fg:getComputedStyle(el).color}));assert.notEqual(nav.bg,nav.fg,route+': navigation foreground must differ from background');}console.log('ROUTE_OK',route,'elements',n);await page.screenshot({path:path.join(OUT,'route-'+route.replace(/[^a-z0-9-]/g,'-')+'-desktop.jpg'),type:'jpeg',quality:80,animations:'disabled'});}
  await page.goto(BASE+'#story',{waitUntil:'networkidle'});
  if(await page.locator('#analyst-drawer.is-open').count())await page.locator('#ag-close').click();
  assert.match(await page.locator('.founder-opening h1').innerText(),/Good judgment/);
  const founderContrast=await page.locator('.founder-letter article').evaluate(el=>{
   const lum=rgb=>{const c=rgb.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4});return c[0]*.2126+c[1]*.7152+c[2]*.0722};
   const bg=lum(getComputedStyle(document.querySelector('.founder-body')).backgroundColor), fg=lum(getComputedStyle(el).color);
   return (Math.max(bg,fg)+.05)/(Math.min(bg,fg)+.05);
  });
  assert.ok(founderContrast>=4.5,'Founder letter must have readable text contrast: '+founderContrast);
  await page.screenshot({path:path.join(OUT,'17-founder-desktop.jpg'),type:'jpeg',quality:90});
  const introSkip=await browser.newPage({viewport:{width:390,height:844}});
  await introSkip.goto(BASE+'#story',{waitUntil:'networkidle'});
  const founderWidth=await introSkip.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:innerWidth}));
  assert.ok(founderWidth.scroll<=founderWidth.width+1,'Founder page mobile overflow');
  await introSkip.screenshot({path:path.join(OUT,'18-founder-mobile.jpg'),type:'jpeg',quality:85,fullPage:true});
  await introSkip.close();console.log('WELCOME_AND_FOUNDER_OK');
  await page.goto(BASE+'#feedback',{waitUntil:'networkidle'});
  await page.locator('#feedback-form input[name="title"]').fill('Evidence selection feedback');
  await page.locator('#feedback-form textarea[name="message"]').fill('A fictional example of feedback about choosing and citing evidence in the investigation workspace.');
  await page.locator('#feedback-form input[name="consent"]').check();
  await page.locator('#feedback-form button[type="submit"]').click();
  assert.ok(await page.locator('#feedback-ready').isVisible());
  assert.match(await page.locator('#feedback-email').getAttribute('href'),/^mailto:eyeghinyane@gmail\.com\?subject=/);
  const downloaded=page.waitForEvent('download');await page.locator('#feedback-download').click();
  assert.equal((await downloaded).suggestedFilename(),'alert-room-feedback.txt');
  console.log('FEEDBACK_DRAFT_DOWNLOAD_OK');
  await page.goto(BASE+'#home',{waitUntil:'networkidle'});
  if(await page.locator('#analyst-drawer.is-open').count())await page.locator('#ag-close').click();
  await page.locator('#ag-launcher').click();
  await page.waitForSelector('#analyst-drawer.is-open',{timeout:10000});
  await page.waitForSelector('#analyst-input',{timeout:10000});
  assert.ok(await page.locator('#analyst-messages').isVisible(),'Interactive chat messages must be visible');
  await page.locator('#analyst-input').fill('What does QA assess?');await page.locator('#analyst-send').click();
  await page.waitForSelector('.analyst-message.coach');
  assert.match(await page.locator('.analyst-message.coach .who').innerText(),/^ANALYST$/);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#ag-launcher').evaluate(el=>el===document.activeElement),true,'Escape returns focus');
  await page.locator('#ag-launcher').click();
  assert.equal(await page.locator('.analyst-message').count(),0,'Close must discard conversation');
  await page.locator('#ag-close').click();
  assert.equal(await page.locator('#analyst-drawer.is-open').count(),0,'Agent must close without route change');
  await page.locator('a[href="#analyst"]').first().click();
  await page.waitForSelector('#analyst-drawer.is-open');
  assert.match(page.url(),/#home$/,'Opening Analyst must not navigate away from current page');
  assert.equal(await page.locator('a[href="./resources.html"]').count(),0,'Official sources link should not appear in footer');
  assert.equal(await page.locator('a[href*="/issues"]').count(),0,'Public issue tracker should not appear in footer');
  await page.locator('.ag-quick [data-analyst-quick="0"]').click();
  assert.match(await page.locator('.analyst-message.user').last().innerText(),/investigat/i,'Quick topic sends immediately');
  assert.equal(await page.locator('.ag-quick').isVisible(),false);
  assert.equal(await page.locator('#analyst-send').isDisabled(),true);
  assert.equal(await page.locator('#analyst-input').inputValue(),'');
  assert.equal(await page.locator('#analyst-model-button').count(),0,'No model setup controls');
  assert.equal(await page.locator('.ag-model-settings').count(),0,'No device settings');
  let promptsOpened=0;const watchDownload=async d=>{promptsOpened++;await d.dismiss()};page.on('dialog',watchDownload);
  await page.locator('#analyst-input').fill('Hi');await page.locator('#analyst-send').click();
  await page.waitForSelector('.analyst-message.coach');
  assert.match(await page.locator('.analyst-message.coach').last().innerText(),/fictional alerts|case coach/i);
  assert.equal(await page.locator('#analyst-load-status').innerText(),'Ready');
  assert.equal(await page.locator('#analyst-load-local').count(),0,'No model downloads in public chat');
  assert.equal(await page.locator('.ag-local-setup,.ag-site-guide').count(),0);
  assert.equal(promptsOpened,0,'Sending never requests model download');
  page.off('dialog',watchDownload);console.log('NO_DEVICE_SETUP_OK');
  await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  await page.screenshot({path:path.join(OUT,'09-analyst-desktop.jpg'),type:'jpeg',quality:75,fullPage:true,animations:'disabled'});
  await page.goto(BASE+'#analyst/AR-3002',{waitUntil:'networkidle'});
  await page.waitForSelector('#analyst-drawer.is-open',{timeout:10000});
  await page.waitForSelector('#analyst-context-label:not([hidden])',{timeout:10000});
  assert.match(await page.locator('#analyst-context-label').innerText(),/AR-3002/);
  assert.equal(await page.locator('#analyst-attach').isChecked(),false,'Case data must be opt-in');

  await page.locator('#analyst-attach').check();
  await page.locator('#analyst-input').fill('Summarize this fictional case evidence');
  await page.locator('#analyst-send').click();
  await page.waitForSelector('.analyst-message.coach');
  const localFacts=await page.locator('.analyst-message.coach').last().innerText();
  assert.match(localFacts,/ATTACHED FICTIONAL CASE · AR-3002/,'Local coach must use explicitly attached case');
  assert.match(localFacts,/TX-\d{4,}/,'Local coach must cite real synthetic transaction records');
  assert.match(localFacts,/credits \$[\d,.]+; debits \$[\d,.]+/i,'Local coach must calculate totals from transactions');
  await page.locator('#analyst-input').fill('Total alert credits and debits');await page.locator('#analyst-input').press('Enter');
  const previous=await page.locator('.analyst-message').first().evaluateHandle(el=>el);
  await page.locator('#analyst-input').fill('What about historical transactions?');await page.locator('#analyst-input').press('Enter');
  assert.match(await page.locator('.analyst-message.coach').last().innerText(),/history scope: 15 records/i);
  assert.ok(await page.evaluate(el=>el===document.querySelector('.analyst-message'),previous),'Earlier message nodes are not recreated on each reply');
  await previous.dispose();
  await page.locator('#analyst-attach').uncheck();
  assert.equal(await page.locator('.analyst-message').count(),0,'Detaching must clear earlier case discussion');

  await page.locator('#ag-close').click();
  await page.goto(BASE+'#workspace',{waitUntil:'networkidle'});
  await page.waitForSelector('#queue-pager');
  assert.equal(await page.locator('#queue-body tr[data-open-case]').count(),10,'Queue pagination should show ten alerts');
  await page.locator('[data-queue-step="1"]').click();
  assert.equal(await page.locator('#queue-body tr[data-open-case]').count(),10,'Next page should show ten alerts');
  await page.locator('#queue-search').fill('AR-3002');
  assert.equal(await page.locator('#queue-body tr[data-open-case]').count(),1,'Queue search must apply across all forty alerts');
  await page.locator('#queue-search').fill('');
  await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  await page.screenshot({path:path.join(OUT,'02-workspace-desktop.jpg'),type:'jpeg',quality:75,fullPage:true,animations:'disabled'});
  await page.goto(BASE+'#case/AR-3002',{waitUntil:'networkidle'});
  assert.equal(await page.locator('.ops-case-steps a').count(),7,'All seven investigation tabs must be labeled and accessible');
  await page.locator('.ops-case-next').click();
  await page.waitForURL(/#case\/AR-3002\/ledger$/);
  await page.waitForFunction(()=>document.querySelector('.ops-case-stephead')?.textContent.includes('Transactions'),{timeout:10000});
  await page.goBack();
  await page.waitForURL(/#case\/AR-3002$/);
  await page.waitForFunction(()=>document.querySelector('.ops-case-stephead')?.textContent.includes('Overview'),{timeout:10000});
  assert.equal(await page.locator('.ops-case-stephead h2').evaluate(el=>el===document.activeElement),true,'Route must focus the current stage heading');
  assert.equal(await page.locator('[data-case-clock]').count(),1,'Every investigation must display a session timer');
  assert.match(await page.locator('.context-grid').first().innerText(),/account reference/i,'Masked fictional account context missing');
  assert.equal(await page.locator('.case-source-record').count(),2,'Each case must show two source extracts');
  await page.locator('.case-source-record summary').first().click();
  assert.match(await page.locator('.case-source-record').first().innerText(),/Ticket order register[\s\S]*AR-3002-DOC-01[\s\S]*TX-\d+/,'Source extract must expose traceable evidence');
  await page.locator('[data-mark-reviewed="kyc"]').click();
  await page.locator('[data-case-tab="ledger"]').click();
  await page.waitForSelector('[data-evidence]');
  assert.equal(await page.locator('[data-evidence]').count(),24);
  const exportBtn=await page.locator('[data-export-ledger]').evaluate(el=>({background:getComputedStyle(el).backgroundColor,color:getComputedStyle(el).color}));
  assert.notEqual(exportBtn.background,exportBtn.color,'Export button foreground and background must differ');
  await page.waitForFunction(()=>document.querySelector('[data-case-clock]')?.textContent!=='00:00:00',{},{timeout:4000});
  const activeBefore=await page.locator('[data-case-clock]').innerText();
  assert.notEqual(activeBefore,'00:00:00','Review clock should advance');
  await page.goto(BASE+'#learn',{waitUntil:'networkidle'});
  await page.waitForTimeout(2100);
  await page.goto(BASE+'#case/AR-3002/ledger',{waitUntil:'networkidle'});
  const seconds=t=>t.split(':').reduce((n,x)=>n*60+Number(x),0);
  const resumed=await page.locator('[data-case-clock]').innerText();
  assert.ok(seconds(resumed)<=seconds(activeBefore)+2,'Review clock pauses away from the case');
  const firstTransaction=page.locator('[data-view-transaction]').first();
  const firstTransactionId=await firstTransaction.getAttribute('data-view-transaction');
  await firstTransaction.click();
  await page.waitForSelector('#transaction-detail[open]');
  assert.ok((await page.locator('#transaction-detail-body').innerText()).includes(firstTransactionId),'Detail must match selected ledger row');
  await page.keyboard.press('Escape');
  await page.locator('[data-claim-case]').click();
  await page.waitForSelector('[data-claim-case]:disabled');
  const ids=[];
  for(const i of [15,16,22]){const e=page.locator('[data-evidence]').nth(i);ids.push(await e.getAttribute('data-evidence'));await e.check();}
  assert.match(await page.locator('[data-case-status]').innerText(),/In progress/);
  assert.equal(await page.locator('[data-evidence-count]').innerText(),'3');
  assert.match(await page.locator('[data-case-status-summary]').innerText(),/In progress/);
  assert.ok(await page.locator('[data-case-evidence-check].checked').count()>0,'Case controls did not update after evidence selection');
  await page.evaluate(async()=>{document.activeElement?.blur();window.scrollTo({top:0,behavior:'instant'});await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))});
  await page.screenshot({path:path.join(OUT,'03-case-ledger.jpg'),type:'jpeg',quality:75,fullPage:true,animations:'disabled'});
  await page.locator('[data-mark-reviewed="ledger"]').click();
  await page.locator('[data-case-tab="workpaper"]').click();
  await page.waitForSelector('[data-case-field="context"]');
  await page.locator('[data-case-field="context"]').fill('This fictional event organizer has a customer baseline involving event ticket payments and supplier expenditure. I reviewed incoming P2P payments and compared them with known activity and possible legitimate explanations. Further documentation could change the conclusion.');
  await page.locator('[data-case-field="decision"]').selectOption('close');
  await page.locator('[data-case-field="narrative"]').fill('From October 1 through October 25, 2026, the account was reviewed for a weekend burst of payments. Transaction IDs '+ids.join(', ')+' demonstrate selected entries from the fictional ledger. Because the customer is an event organizer, the activity may be consistent with ticket collections and a documented venue expense. The assessment compares amounts, timing, counterparties, expected activity, and unresolved risk before recommending closure. The case should be closed based on the available fictional context.');
  await fillEventEvidence(page,ids,'close');
  await page.locator('#case-attest').check();
  page.once('dialog',dialog=>dialog.accept());
  await page.locator('[data-submit-case]').click();
  await page.waitForURL(/#qa\/QA-/, {timeout:12000});
  await page.waitForSelector('.qa-score',{timeout:10000});assert.ok(await page.locator('.qa-score').count()>0,'QA score missing');
  assert.match(await page.locator('#view').innerText(),/Automated evidence checks satisfied/);
  assert.ok(await page.locator('.ar-score-pass').isVisible());
  assert.ok(await page.locator('.ar-finding-index').count()>0);
  const layout=await page.locator('.qa-score').evaluate(el=>{const ran=document.createRange();ran.selectNodeContents(el.firstChild);const score=ran.getBoundingClientRect(),tail=el.querySelector('small').getBoundingClientRect();return {scoreRight:score.right,tailLeft:tail.left}});
  assert.ok(layout.tailLeft>=layout.scoreRight-2,'QA denominator overlaps numerical score');
  assert.ok(await page.locator('[data-download-qa]').count()>0,'Exportable QA report missing');
  console.log('FULL_CASE_QA_OK',page.url(),'layout',JSON.stringify(layout));
  await page.evaluate(()=>{const toast=document.querySelector('#toast');if(toast)toast.hidden=true;window.scrollTo({top:0,behavior:'instant'})});
  await page.screenshot({path:path.join(OUT,'04-qa-report.jpg'),type:'jpeg',quality:76,fullPage:true,animations:'disabled'});
  const sidebar=await page.locator('.ops-global-nav').evaluate(el=>({width:el.getBoundingClientRect().width,scroll:el.scrollWidth}));
  assert.ok(sidebar.width>=170&&sidebar.scroll<=sidebar.width+2,'QA sidebar must contain its labels');
  const reportHash=page.url().split('#')[1];
  await page.goto(BASE+'#reviewer',{waitUntil:'networkidle'});
  await page.locator('[data-open-reviewer]').first().click();
  await page.waitForSelector('#review-form');
  const scores=[25,20,20,15,10,10];
  for(let i=0;i<6;i++)await page.locator('input[name="score'+i+'"]').fill(String(scores[i]));
  await page.locator('textarea[name="comments"]').fill('The fictional evidence IDs are traceable and the account profile provides a reasonable explanation. The analyst may improve the chronology with exact amounts and counterparties to strengthen the case conclusion.');
  await page.locator('#review-form button[type="submit"]').click();
  await page.waitForURL(/#qa\/QA-/);
  await page.waitForFunction(()=>document.querySelector('#view')?.textContent?.includes('Local reviewer feedback'),null,{timeout:10000});
  assert.match(await page.locator('#view').innerText(),/Local reviewer feedback/);
  console.log('MANUAL_REVIEW_OK',page.url());
  const mobile=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
  mobile.on('pageerror',e=>errors.push('MOBILE: '+e.message));
  await mobile.goto(BASE+'#home',{waitUntil:'networkidle'});
  await mobile.waitForSelector('#home-title',{timeout:12000});
  assert.ok(await mobile.locator('.ar-premiere-primary').isVisible(),'Mobile CTA available without waiting');
  await mobile.locator('.ar-film-screen').scrollIntoViewIfNeeded();
  await mobile.waitForFunction(()=>{const v=document.querySelector('#ar-opening-video');return v?.readyState>=2&&v.currentTime>.15});
  assert.equal(await mobile.locator('#ar-opening-video').evaluate(v=>v.playsInline&&v.muted),true);
  const mobileFilm=await mobile.locator('.ar-film-screen').evaluate(el=>{const r=el.getBoundingClientRect();return {w:r.width,h:r.height,left:r.left,right:r.right,vw:innerWidth};});
  assert.ok(Math.abs(mobileFilm.w/mobileFilm.h-16/9)<.05&&mobileFilm.left>=0&&mobileFilm.right<=mobileFilm.vw,'Mobile video is not cropped or overflowing');
  await mobile.screenshot({path:path.join(OUT,'00-opening-mobile.jpg'),type:'jpeg',quality:85,fullPage:false,animations:'allow'});
  await mobile.locator('.ar-film-skip').click();
  assert.equal(await mobile.locator('#ar-opening-video').evaluate(v=>v.paused),true);
  await mobile.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  await mobile.screenshot({path:path.join(OUT,'05-home-mobile.jpg'),type:'jpeg',quality:70,fullPage:true,animations:'disabled'});
  await mobile.goto(BASE+'#sar-lab',{waitUntil:'networkidle'});
  await mobile.waitForSelector('#sar-practice-form');
  assert.ok(await mobile.locator('[name=subject]').isVisible());
  const labSize=await mobile.evaluate(()=>({w:innerWidth,sw:document.documentElement.scrollWidth}));
  assert.ok(labSize.sw<=labSize.w+4,'SAR lab page horizontal overflow');
  await mobile.screenshot({path:path.join(OUT,'23-sar-training-mobile.jpg'),type:'jpeg',quality:85,fullPage:true});
  await mobile.goto(BASE+'#home',{waitUntil:'networkidle'});
  const overflow=await mobile.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:window.innerWidth}));
  console.log('MOBILE_OVERFLOW',JSON.stringify(overflow));
  assert.ok(overflow.scroll<=overflow.viewport+4,'Unexpected horizontal mobile overflow');
  await mobile.locator('.nav-toggle').click();assert.ok(await mobile.locator('.top-links').isVisible());
  console.log('MOBILE_NAV_OK');
  if(await mobile.locator('#analyst-drawer.is-open').count())await mobile.locator('#ag-close').click();
  await mobile.locator('#ag-launcher').click();
  await mobile.waitForSelector('#analyst-drawer.is-open');
  const agentMobile=await mobile.evaluate(()=>({width:document.querySelector('#analyst-drawer').getBoundingClientRect().width,viewport:innerWidth}));
  assert.ok(Math.abs(agentMobile.width-agentMobile.viewport)<=2,'Agent must fill mobile viewport without overflow');
  await mobile.screenshot({path:path.join(OUT,'11-analyst-agent-mobile.jpg'),type:'jpeg',quality:75,fullPage:false,animations:'disabled'});
  assert.equal(await mobile.locator('#analyst-drawer').getAttribute('aria-modal'),'true');
  assert.equal(await mobile.locator('.ag-drawer-header').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(16, 16, 16)');
  assert.equal(await mobile.locator('.ag-drawer-header .ag-avatar').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(124, 255, 196)');
  assert.equal(await mobile.locator('main').getAttribute('inert'),'');
  await mobile.keyboard.press('Escape');
  assert.equal(await mobile.locator('main').getAttribute('inert'),null);
  for(const [route,selector,file] of [['workspace','#ops-mobile-cards .ops-mobile-card','06-workspace-mobile.jpg'],['case/AR-3002','.case-tabs','07-case-mobile.jpg'],['qa','#qa-filter','08-qa-mobile.jpg'],['analyst','#analyst-root .ag-chat','10-analyst-mobile.jpg']]){
   await mobile.goto(BASE+'#'+route,{waitUntil:'networkidle'});
   await mobile.waitForSelector(selector,{timeout:10000});
   if(route==='workspace'){
    assert.equal(await mobile.locator('#ops-mobile-cards a.ops-mobile-card').count(),10,'Mobile queue must display ten tappable alert cards');
    assert.equal(await mobile.locator('.ops-mobile-card').first().evaluate(el=>getComputedStyle(el).display),'block','Mobile cases must be real cards, not a clipped table');
    assert.equal(await mobile.locator('.ops-queue-scroll').evaluate(el=>getComputedStyle(el).display),'none','Wide alert table should be hidden on narrow screens');
    assert.ok(await mobile.locator('.ops-mobile-card-footer').first().innerText().then(t=>t.includes('Open investigation')),'Each mobile card needs a clear action');
    const position=await mobile.locator('.console-main').evaluate(el=>el.getBoundingClientRect().left);
    assert.ok(position<=24,'Mobile workspace must not have a redundant left navigation rail: '+position);
   }
   const dim=await mobile.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:window.innerWidth}));
   if(dim.scroll>dim.viewport+4){const bad=await mobile.evaluate(()=>Array.from(document.querySelectorAll('body *')).map(el=>({node:el.tagName,cls:typeof el.className==='string'?el.className:'',right:Math.round(el.getBoundingClientRect().right),width:Math.round(el.getBoundingClientRect().width)})).filter(x=>x.right>window.innerWidth+6&&x.width>0).slice(0,14));console.log('OVERFLOW_ELEMENTS',route,JSON.stringify(bad));}
   assert.ok(dim.scroll<=dim.viewport+4,'Mobile horizontal overflow on '+route+': '+JSON.stringify(dim));
   await mobile.screenshot({path:path.join(OUT,file),type:'jpeg',quality:72,fullPage:true,animations:'disabled'});
   console.log('MOBILE_ROUTE_OK',route);
  }

  if(await mobile.locator('#analyst-drawer.is-open').count())await mobile.locator('#ag-close').click();
  // Complete casework and resubmission on a fresh 390px browser context.
  await mobile.goto(BASE+'#case/AR-3002',{waitUntil:'networkidle'});
  await mobile.locator('[data-mark-reviewed="kyc"]').click();
  await mobile.locator('.ops-case-next').click();
  const mids=[];for(const i of [15,16,22]){const el=mobile.locator('[data-evidence]').nth(i);mids.push(await el.getAttribute('data-evidence'));await el.check();}
  assert.equal(await mobile.locator('[data-evidence-count]').innerText(),'3');
  await mobile.locator('[data-mark-reviewed="ledger"]').click();
  await mobile.locator('[data-case-tab="workpaper"]').click();
  await mobile.locator('[data-case-field="context"]').fill('The fictional customer is an event organizer. Compare expected ticket collections and venue expenses against the observed payment dates and counterparties; documents are not independently verified.');
  await mobile.locator('[data-case-field="decision"]').selectOption('rfi');
  await mobile.locator('[data-case-field="narrative"]').fill('Review of October 2026 payments, including '+mids.join(', ')+', identifies incoming ticket-sized credits and outgoing payments. The customer baseline supports an event explanation, but an event ledger and venue invoice remain unverified. Request these records to reconcile dates, amounts and beneficiaries before deciding whether closure is supported.');
  await fillEventEvidence(mobile,mids,'rfi');
  await mobile.locator('[data-case-field="group0"]').fill('1');
  await mobile.locator('#case-attest').check();mobile.once('dialog',d=>d.accept());await mobile.locator('[data-submit-case]').click();
  await mobile.waitForURL(/#qa\/QA-/);await mobile.waitForSelector('.qa-score');
  assert.match(await mobile.locator('#view').innerText(),/Reconcile the activity totals/);
  await mobile.screenshot({path:path.join(OUT,'12-qa-report-mobile.jpg'),type:'jpeg',quality:80,fullPage:true});
  await mobile.locator('a[href="#case/AR-3002"]').first().click();
  await mobile.locator('[data-case-tab="workpaper"]').click();
  assert.match(await mobile.locator('[data-case-field="narrative"]').inputValue(),new RegExp(mids[0]));
  await fillEventEvidence(mobile,mids,'rfi');
  await mobile.locator('#case-attest').check();mobile.once('dialog',d=>d.accept());await mobile.locator('[data-submit-case]').click();
  await mobile.waitForURL(/#qa\/QA-/);await mobile.waitForSelector('.qa-score');
  assert.match(await mobile.locator('#view').innerText(),/Alternative disposition accepted/);
  assert.match(await mobile.locator('#view').innerText(),/cycle 2/i);
  console.log('MOBILE_SUBMISSION_REVISION_OK');
  const unsupported=await browser.newPage({viewport:{width:390,height:844}});
  const modelRequests=[];unsupported.on('request',r=>{if(/analyst-ondevice|analyst-loader-ui|huggingface|esm\.run|cdn\.jsdelivr|esm\.sh/i.test(r.url()))modelRequests.push(r.url());});
  await unsupported.addInitScript(()=>Object.defineProperty(navigator,'gpu',{get:()=>undefined,configurable:true}));
  await unsupported.goto(BASE+'#home',{waitUntil:'networkidle'});
  await unsupported.locator('#ag-launcher').click();
  assert.equal(await unsupported.locator('#analyst-load-local,.ag-local-setup,.ag-site-guide').count(),0);
  await unsupported.locator('#analyst-input').fill('Hi');await unsupported.locator('#analyst-input').press('Enter');
  await unsupported.waitForSelector('.analyst-message.coach');
  assert.match(await unsupported.locator('.analyst-message.coach .who').innerText(),/^ANALYST$/);
  assert.deepEqual(modelRequests,[],'Chat never loads external model/runtime scripts');
  await unsupported.screenshot({path:path.join(OUT,'13-analyst-simple-mobile.jpg'),type:'jpeg',quality:80,fullPage:false});
  await unsupported.close();console.log('DOWNLOAD_FREE_ANALYST_OK');

  const reduced=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
  await reduced.goto(BASE+'#home',{waitUntil:'networkidle'});
  assert.equal(await reduced.locator('#ar-opening-video').evaluate(v=>v.paused&&!v.getAttribute('src')),true,'Reduced motion shows poster and does not load video automatically');
  assert.ok(await reduced.locator('#home-title').isVisible(),'Reduced-motion headline visible immediately');
  assert.ok(await reduced.locator('.ar-premiere-primary').isVisible(),'Reduced-motion CTA visible immediately');
  await reduced.locator('.ar-film-play').click();
  await reduced.waitForFunction(()=>document.querySelector('#ar-opening-video').currentTime>.15);
  await reduced.locator('.ar-film-skip').click();
  assert.ok(await reduced.locator('#ar-opening-video').evaluate(v=>v.paused));
  await reduced.screenshot({path:path.join(OUT,'15-home-reduced-motion-mobile.jpg'),type:'jpeg',quality:85,fullPage:false});
  await reduced.close();
  // Mocked transport checks prove client behavior; no live-provider inference claim.
  const hosted=await browser.newPage({viewport:{width:390,height:844}});
  await hosted.route('**/analyst-config.js',route=>route.fulfill({contentType:'application/javascript',body:'window.AR_HOSTED_ANALYST={endpoint:"'+BASE+'test-api"};'}));
  let sent,calls=0;await hosted.route('**/test-api',async route=>{calls++;sent=route.request().postDataJSON();await route.fulfill({json:{answer:'Test response: compare the customer baseline. <img src=x onerror=alert(1)>'}})});
  await hosted.goto(BASE+'#case/AR-3002',{waitUntil:'networkidle'});await hosted.locator('#ag-launcher').click();
  await hosted.locator('#analyst-input').fill('Local question before hosted consent');await hosted.locator('#analyst-send').click();await hosted.waitForSelector('.analyst-message.coach');assert.equal(calls,0);
  await hosted.locator('.ag-context details summary').click();
  await hosted.locator('#analyst-host-consent').check();assert.equal(await hosted.locator('.analyst-message').count(),0,'Switching mode clears local conversation');
  await hosted.locator('#analyst-access-token').fill('test-only-private-access-token-123456789');
  await hosted.locator('#analyst-input').fill('What should I compare?');await hosted.locator('#analyst-send').click();
  await hosted.waitForSelector('.analyst-message.assistant');
  assert.equal(sent.caseId,'','Case context must be opt-in');assert.ok(!JSON.stringify(sent).includes('test-only-private-access-token'));assert.equal(sent.revision,'');assert.equal(sent.messages.length,1);
  assert.equal(await hosted.locator('.analyst-message.assistant img').count(),0,'Response is rendered as text, not executable HTML');
  await hosted.locator('#analyst-attach').check();await hosted.locator('#analyst-input').fill('Compare the fictional case');await hosted.locator('#analyst-send').click();
  await hosted.waitForSelector('.analyst-message.assistant');
  assert.equal(sent.caseId,'AR-3002');assert.equal(sent.revision,'2026-12-v2');assert.deepEqual(Object.keys(sent).sort(),['caseId','messages','revision']);assert.equal(sent.messages.length,1,'Attaching begins fresh conversation');
  await hosted.screenshot({path:path.join(OUT,'19-chat-transport-test.jpg'),type:'jpeg',quality:85});
  await hosted.locator('#analyst-attach').uncheck();assert.equal(await hosted.locator('.analyst-message').count(),0);
  await hosted.unroute('**/test-api');await hosted.route('**/test-api',route=>route.fulfill({status:503,json:{error:'Unavailable'}}));
  await hosted.locator('#analyst-input').fill('Another question');await hosted.locator('#analyst-send').click();
  await hosted.waitForSelector('.analyst-message.error');assert.match(await hosted.locator('.analyst-message.error').innerText(),/temporarily unavailable/);
  await hosted.locator('#ag-close').click();await hosted.locator('#ag-launcher').click();
  assert.equal(await hosted.locator('.analyst-message').count(),0,'Close clears questions and responses');
  await hosted.close();console.log('HOSTED_CHAT_MOCKED_TRANSPORT_OK');
  // Same-origin tabs share persistent storage but must NOT share practice state.
  const isolation=await browser.newContext({viewport:{width:1000,height:800},acceptDownloads:true});
  const first=await isolation.newPage();
  await first.goto(BASE+'#workspace',{waitUntil:'networkidle'});
  await first.evaluate(()=>{const old={lessons:{'foundations-0':true},notes:{'foundations-0':'OLD NOTE'},casework:{'AR-3002':{assignee:'You',notes:'OLD DRAFT'}},submissions:[{id:'OLD-QA',caseId:'AR-3002'}]};localStorage.setItem('tar-public-release-v1',JSON.stringify(old));localStorage.setItem('tar-public-release-v2',JSON.stringify(old));sessionStorage.setItem('tar-public-release-v2',JSON.stringify(old));localStorage.setItem('unrelated-origin-data','keep');});
  const fresh=async p=>{
    await p.goto(BASE+'#workspace',{waitUntil:'networkidle'});
    assert.deepEqual(await p.locator('.desk-summary strong').allTextContents(),['40','40','0','0']);
    await p.goto(BASE+'#progress',{waitUntil:'networkidle'});
    assert.match(await p.locator('.metric').filter({hasText:'LESSONS / SESSION'}).innerText(),/0\/36/);
    assert.match(await p.locator('#view').innerText(),/No investigations submitted/);
    await p.goto(BASE+'#lesson/foundations-0',{waitUntil:'networkidle'});
    assert.equal(await p.locator('[data-lesson-note]').inputValue(),'');
    await p.goto(BASE+'#case/AR-3002/workpaper',{waitUntil:'networkidle'});
    assert.equal(await p.locator('[data-case-field="notes"]').inputValue(),'');
    await p.goto(BASE+'#case/AR-3002/ledger',{waitUntil:'networkidle'});
    assert.equal(await p.locator('[data-evidence]:checked').count(),0);
  };
  await first.reload({waitUntil:'networkidle'});await fresh(first);
  await first.locator('[data-claim-case]').click();await first.locator('[data-evidence]').nth(15).check();
  await first.goto(BASE+'#case/AR-3002/workpaper',{waitUntil:'networkidle'});
  await first.locator('[data-case-field="notes"]').fill('CURRENT VISIT ONLY');
  await first.goto(BASE+'#lesson/foundations-0',{waitUntil:'networkidle'});
  await first.locator('[data-lesson-note]').fill('SESSION NOTE');await first.locator('[data-complete]').click();
  await first.goto(BASE+'#workspace',{waitUntil:'networkidle'});
  assert.deepEqual(await first.locator('.desk-summary strong').allTextContents(),['40','39','1','0']);
  const second=await isolation.newPage();await fresh(second);
  await first.goto(BASE+'#case/AR-3002/workpaper',{waitUntil:'networkidle'});
  assert.equal(await first.locator('[data-case-field="notes"]').inputValue(),'CURRENT VISIT ONLY');
  await first.goto(BASE+'#lesson/foundations-0',{waitUntil:'networkidle'});
  assert.equal(await first.locator('[data-lesson-note]').inputValue(),'SESSION NOTE');
  await first.goto(BASE+'#progress',{waitUntil:'networkidle'});
  assert.match(await first.locator('.metric').filter({hasText:'LESSONS / SESSION'}).innerText(),/1\/36/);
  await first.reload({waitUntil:'networkidle'});await fresh(first);
  await first.locator('[data-claim-case]').click();
  await first.goto(BASE+'#workspace',{waitUntil:'networkidle'});
  first.once('dialog',d=>d.accept());await first.locator('[data-reset]').click();await first.waitForLoadState('networkidle');
  await first.waitForFunction(()=>document.querySelectorAll('.desk-summary strong')[1]?.textContent==='40');
  assert.equal(await first.evaluate(()=>localStorage.getItem('unrelated-origin-data')),'keep');
  assert.match(await first.evaluate(()=>localStorage.getItem('tar-public-release-v2')),/OLD DRAFT/);
  assert.match(await first.evaluate(()=>localStorage.getItem('tar-public-release-v1')),/OLD DRAFT/);
  assert.ok(!(await first.evaluate(()=>JSON.stringify(localStorage))).includes('CURRENT VISIT ONLY'));
  await isolation.close();console.log('FRESH_SESSION_ISOLATION_OK');
  // Exercise dashboard with actual submissions created by this browser journey.
  await mobile.goto(BASE+'#progress',{waitUntil:'networkidle'});
  assert.equal(await mobile.locator('.ar-performance-chart').count(),1);
  assert.equal(await mobile.locator('.ar-performance-module').count(),6);
  assert.equal(await mobile.locator('.ar-performance-grid').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),1);
  assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+4),'Mobile performance page overflow');
  const actual=(await mobile.locator('table.data-grid tbody tr td:nth-child(4)').allTextContents()).map(t=>Number(t.split('/')[0]));
  assert.equal(actual.length,2);
  assert.match(await mobile.locator('#view').innerText(),new RegExp(String(Math.round((actual[0]+actual[1])/2*10)/10)+'/100'));
  await mobile.locator('#performance-kind').selectOption('Business cash deposits');
  assert.match(await mobile.locator('#view').innerText(),/No investigations submitted within these filters/);
  await mobile.locator('#performance-kind').selectOption('all');
  await mobile.locator('#performance-days').selectOption('7');
  assert.equal(await mobile.locator('.ar-performance-chart').count(),1);
  await mobile.screenshot({path:path.join(OUT,'24-performance-mobile.jpg'),type:'jpeg',quality:85,fullPage:true});
  // Desktop exports from actual case QA and lesson activity, never storage fixtures.
  await page.goto(BASE+'#lesson/foundations-0',{waitUntil:'networkidle'});
  await page.locator('[data-lesson-note]').fill('PRIVATE EXPORT SENTINEL');
  await page.locator('[data-complete]').click();
  await page.goto(BASE+'#progress',{waitUntil:'networkidle'});
  assert.match(await page.locator('.metric').filter({hasText:'LESSONS / SESSION'}).innerText(),/1\/36/);
  assert.equal(await page.locator('.ar-performance-chart').count(),1);
  for(const fmt of ['csv','pdf']){
    const promise=page.waitForEvent('download');await page.locator('[data-performance-export="'+fmt+'"]').click();const dl=await promise,body=fs.readFileSync(await dl.path(),'utf8');
    assert.ok(dl.suggestedFilename().endsWith('.'+fmt));assert.ok(!body.includes('PRIVATE EXPORT SENTINEL'));
    assert.ok(fmt==='pdf'?body.startsWith('%PDF-1.4'):body.includes('current_qa_average'));
  }
  await page.screenshot({path:path.join(OUT,'25-performance-desktop.jpg'),type:'jpeg',quality:85,fullPage:true});
  console.log('PERFORMANCE_DASHBOARD_OK');
  const secure=await browser.newPage({viewport:{width:900,height:800}});
  const secureErrors=[];secure.on('pageerror',e=>secureErrors.push(e.message));
  await secure.addInitScript(()=>{if(sessionStorage.getItem('security-fixture'))return;sessionStorage.setItem('security-fixture','1');localStorage.setItem('unrelated-origin-data','keep');localStorage.setItem('tar-public-release-v2',JSON.stringify({lessons:{'foundations-0':true},notes:{'foundations-0':'<img src=x onerror="window.__injected=1">'},casework:{"AR-9999":{}},submissions:[null,{caseId:'AR-9999'}],quizHistory:{},sarHistory:[]}));});
  await secure.goto(BASE+'#lesson/foundations-0',{waitUntil:'networkidle'});
  assert.equal(await secure.locator('[data-lesson-note]').inputValue(),'','Old stored notes are never restored');
  await secure.locator('[data-lesson-note]').fill('<img src=x onerror="window.__injected=1">');
  await secure.locator('[data-save-lesson]').click();
  await secure.goto(BASE+'#learn',{waitUntil:'networkidle'});
  await secure.goto(BASE+'#lesson/foundations-0',{waitUntil:'networkidle'});
  assert.match(await secure.locator('[data-lesson-note]').inputValue(),/<img src=x/);
  assert.equal(await secure.evaluate(()=>window.__injected),undefined);
  await secure.goto(BASE+'#%E0%A4%A',{waitUntil:'networkidle'});
  await secure.waitForSelector('#home-title');
  await secure.goto(BASE+'#progress',{waitUntil:'networkidle'});
  assert.match(await secure.locator('#view').innerText(),/No current-rubric scores/);
  secure.once('dialog',d=>d.accept());await secure.locator('[data-reset]').click();
  assert.equal(await secure.evaluate(()=>localStorage.getItem('unrelated-origin-data')),'keep');
  assert.match(await secure.evaluate(()=>localStorage.getItem('tar-public-release-v2')),/AR-9999/,'Old data stays untouched');
  await secure.goto(BASE+'#lesson/foundations-0',{waitUntil:'networkidle'});
  assert.equal(await secure.locator('[data-lesson-note]').inputValue(),'');
  assert.deepEqual(secureErrors,[]);
  await secure.close();console.log('STORAGE_AND_ROUTE_SECURITY_OK');


  assert.deepEqual(errors,[],'Browser errors: '+errors.join('; '));
  console.log('VISUAL_QA_PASS All routes, case submissions, QA, manual review and mobile navigation');
 }finally{await browser.close()}
})().catch(e=>{console.error('VISUAL_QA_FAIL',e.stack||e);process.exitCode=1});
