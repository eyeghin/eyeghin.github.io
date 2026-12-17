/* Release gate: real browser engines, route census, keyboard, axe and resource budgets. */
const {chromium,firefox,webkit}=require('playwright-core');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const BASE=process.env.AR_QA_BASE||'http://127.0.0.1:8000/the-alert-room/',OUT=path.join(__dirname,'../release-qa');
const name=process.env.AR_BROWSER||'chromium',engine={chromium,firefox,webkit}[name];
fs.mkdirSync(OUT,{recursive:true});
const report={engine:name,version:'',routes:[],accessibility:[],links:[],externalLinks:[],checks:[],errors:[]};
const check=(label,fn)=>Promise.resolve().then(fn).then(()=>report.checks.push({label,status:'passed'})).catch(e=>{report.checks.push({label,status:'failed',error:String(e)});});
(async()=>{
 const browser=await engine.launch(name==='chromium'&&process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN,headless:true,args:['--no-sandbox']}:{headless:true});
 report.version=browser.version();
 try{
  const context=await browser.newContext({ignoreHTTPSErrors:BASE.startsWith('https://127.0.0.1:'),viewport:{width:1440,height:900},reducedMotion:'reduce',acceptDownloads:true});
  const page=await context.newPage(),hashes=new Set(),external=new Set(),assets=new Set();
  page.on('pageerror',e=>report.errors.push(String(e)));page.on('response',r=>{if(r.url().startsWith(BASE)&&r.status()>=400)report.errors.push('HTTP '+r.status()+' '+r.url());});
  const initialization=[];
  page.on('requestfailed',r=>initialization.push({url:r.url(),failure:r.failure()?.errorText}));
  page.on('console',m=>{if(m.type()==='error')initialization.push({console:m.text().slice(0,500)});});
  await page.goto(BASE+'#home',{waitUntil:'load'});
  try{await page.waitForFunction(()=>Array.isArray(window.AR_CASES)&&Array.isArray(window.AR_COURSES)&&document.body.dataset.arRoute==='home',{},{timeout:15000});}
  catch(e){report.initialization={url:page.url(),title:await page.title(),events:initialization,scripts:await page.locator('script[src]').evaluateAll(els=>els.map(e=>e.src))};throw e;}
  const data=await page.evaluate(()=>({cases:window.AR_CASES.map(c=>({id:c.id,kind:c.kind})),courses:window.AR_COURSES.map(c=>({id:c.id,count:c.lessons.length}))}));
  const representative=data.cases.filter((c,i,a)=>a.findIndex(x=>x.kind===c.kind)===i);
  const routeList=['home','home/about','home/contact','learn','quiz','sar-lab','workspace','qa','reviewer','progress','privacy','feedback','story',...data.courses.flatMap(c=>['course/'+c.id,...Array.from({length:c.count},(_,i)=>'lesson/'+c.id+'-'+i)]),...data.cases.map(c=>'case/'+c.id),...representative.flatMap(c=>['ledger','flow','timeline','workpaper','notes','audit'].map(t=>'case/'+c.id+'/'+t))];
  const auditRoutes=new Set(['home','learn','quiz','sar-lab','workspace','case/AR-3002','case/AR-3002/ledger','case/AR-3002/flow','case/AR-3002/workpaper','qa','reviewer','progress','privacy','feedback','lesson/foundations-0']);
  const collect=async()=>{
    const links=await page.locator('a[href],link[href],script[src],video[poster],img[src]').evaluateAll(els=>els.map(e=>({tag:e.tagName,raw:e.getAttribute('href')||e.getAttribute('src')||e.getAttribute('poster'),rel:e.getAttribute('rel')})));
    for(const x of links){if(!x.raw)continue;if(x.tag==='A'&&x.raw.startsWith('#'))hashes.add(x.raw.slice(1));else{try{const u=new URL(x.raw,BASE);if(u.origin===new URL(BASE).origin){u.hash='';assets.add(u.href);}else if(x.tag==='A'&&u.protocol==='https:')external.add(u.href);}catch{}}}
  };
  async function visit(route,scan){
    const t=Date.now();await page.evaluate(h=>location.hash='#'+h,route);
    await page.waitForFunction(()=>document.querySelector('#view h1')&&document.querySelector('#view h1').isConnected);
    await page.waitForFunction(()=>document.body.dataset.arRoute===location.hash.slice(1).split('/')[0]);
    // A route may retain the same route name; settle the hash event and layout.
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const meta=await page.evaluate(()=>({title:document.title,h1:document.querySelector('#view h1')?.innerText,headings:document.querySelectorAll('#view h1').length,overflow:document.documentElement.scrollWidth-innerWidth}));
    assert.ok(!meta.title.startsWith('Not found'),route);assert.equal(meta.headings,1,route);
    assert.ok(meta.overflow<=4,route+' overflow '+meta.overflow);
    report.routes.push({route,ms:Date.now()-t,...meta});
    await collect();
    if(scan){if(!await page.evaluate(()=>typeof window.axe==='object'))await page.evaluate(fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8'));const result=await page.evaluate(async()=>await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}));report.accessibility.push({route,theme:await page.locator('html').getAttribute('data-theme'),violations:result.violations.map(v=>({id:v.id,impact:v.impact,help:v.help,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))})),incomplete:result.incomplete.map(v=>({id:v.id,nodes:v.nodes.length})),passes:result.passes.length});}
  }
  await check('desktop route census and accessibility scan',async()=>{for(const route of routeList){try{await visit(route,name==='chromium'&&auditRoutes.has(route));}catch(e){report.errors.push(route+': '+String(e));}}assert.equal(report.routes.length,routeList.length,'Route census incomplete');});
  await check('internal link targets and local assets',async()=>{
    const expected=new Set(routeList);for(const h of hashes){if(h==='main'||h==='coach'||h==='analyst'||h.startsWith('analyst/')||h==='home/contact-details')continue;assert.ok(expected.has(h)||h.startsWith('coach/')||h.startsWith('case/')&&data.cases.some(c=>h.split('/')[1]===c.id)&&['overview','ledger','flow','timeline','workpaper','notes','audit'].includes(h.split('/')[2]),'Unknown internal link #'+h);}
    for(const url of assets){const r=await context.request.get(url,{timeout:12000});report.links.push({url,status:r.status()});assert.ok(r.ok(),url);}
  });
  await check('studio reference palettes and functioning Academy search',async()=>{
    assert.equal(await page.locator('html').getAttribute('data-theme'),'studio');
    for(const [route,expected] of [['home','rgb(8, 10, 26)'],['learn','rgb(16, 29, 52)'],['course/foundations','rgb(16, 29, 52)'],['lesson/foundations-0','rgb(16, 29, 52)'],['quiz','rgb(16, 29, 52)'],['sar-lab','rgb(16, 29, 52)'],['workspace','rgb(255, 255, 255)'],['case/AR-3002/ledger','rgb(255, 255, 255)'],['qa','rgb(8, 10, 26)'],['reviewer','rgb(8, 10, 26)'],['progress','rgb(8, 10, 26)'],['story','rgb(8, 10, 26)'],['privacy','rgb(8, 10, 26)'],['feedback','rgb(8, 10, 26)']]){
      await visit(route,false);
      assert.equal(await page.locator('#view').evaluate(el=>getComputedStyle(el).backgroundColor),expected,route);
      assert.equal(await page.locator('.nav-shell').evaluate(el=>getComputedStyle(el).backgroundColor),route==='home'?'rgb(255, 255, 255)':expected,route);
      if(['home','learn','workspace','qa','progress'].includes(route))await page.screenshot({path:path.join(OUT,name+'-studio-'+route+'.jpg'),type:'jpeg',quality:87});
    }
    await visit('case/AR-3003',false);
    assert.ok(await page.locator('.ar-customer-identity').isVisible());
    assert.match(await page.locator('.ar-customer-identity').innerText(),/Fictional profile/);
    assert.match(await page.locator('.ar-customer-identity').innerText(),/not identity verification or case evidence/);
    assert.ok(await page.locator('.ar-customer-portrait').evaluate(el=>getComputedStyle(el).backgroundImage.includes('customer-portraits.svg')));
    await page.screenshot({path:path.join(OUT,name+'-fictional-customer.jpg'),type:'jpeg',quality:90});
    await visit('case/AR-3002',false);assert.equal(await page.locator('.ar-customer-portrait svg').count(),1);
    await visit('learn',false);assert.equal(await page.locator('.ar-study-feature').count(),4);
    assert.equal(await page.locator('.learning-tile:visible').count(),6);
    await page.locator('[data-study-filter="kyc"]').click();
    assert.equal(await page.locator('.learning-tile:visible').count(),1);
    assert.equal(await page.locator('.learning-tile:visible').getAttribute('data-study-track'),'kyc');
    await page.locator('[data-study-filter="all"]').click();
    await page.locator('#ar-study-search').fill('transaction monitoring');
    assert.ok(await page.locator('.learning-tile:visible').count()>=1);
    await page.locator('#ar-study-search').fill('no matching test track zzz');
    assert.equal(await page.locator('.learning-tile:visible').count(),0);
    await page.locator('#ar-study-search').fill('');
    assert.equal(await page.locator('.learning-tile:visible').count(),6);
  });
  await check('consistent palette, navigation dimensions and heading scale across product routes',async()=>{
    await page.locator('#ar-theme-toggle').selectOption('light');
    const samples=[];
    for(const route of ['home','learn','workspace','case/AR-3002/ledger','qa','reviewer','progress','sar-lab','privacy','feedback','story','lesson/foundations-0']){
      await visit(route,false);
      const x=await page.evaluate(()=>{const n=document.querySelector('.nav-shell'),h=document.querySelector('#view h1');return {canvas:getComputedStyle(document.querySelector('#view')).backgroundColor,nav:getComputedStyle(n).backgroundColor,height:Math.round(n.getBoundingClientRect().height),font:getComputedStyle(h).fontSize,text:getComputedStyle(h).color,link:getComputedStyle(document.querySelector('.top-links a')).fontSize};});
      samples.push({route,...x});assert.equal(x.canvas,'rgb(255, 255, 255)',route);assert.equal(x.nav,'rgb(255, 255, 255)',route);assert.equal(x.height,80,route);assert.equal(x.text,route==='home'?'rgb(16, 19, 46)':'rgb(16, 29, 52)',route);
      if(route==='home')assert.ok(parseFloat(x.font)>=35,'Editorial panel title');else if(!route.startsWith('case/')&&samples.length>2)assert.equal(x.font,samples[1].font,route+' inner heading scale');assert.equal(x.link,samples[0].link,route+' nav font');assert.ok(parseFloat(x.font)>=36,route+' readable heading');assert.ok(parseFloat(x.link)>=16,route+' readable navigation');
      if(['home','learn','workspace','case/AR-3002/ledger','qa','progress'].includes(route))await page.screenshot({path:path.join(OUT,name+'-theme-'+route.replace(/\//g,'-')+'.jpg'),type:'jpeg',quality:85});
    }
    report.theme=samples;
  });
  await check('site-wide dark theme, editorial homepage, route continuity and fresh-session default',async()=>{
    await visit('home',false);
    assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
    assert.equal(await page.locator('.ar-concept-panel').count(),3);
    assert.equal(await page.locator('.ar-white-editorial').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 255, 255)');
    assert.ok(await page.locator('.ar-brand-mark svg').first().isVisible());
    assert.equal(await page.locator('.ar-editorial-chapter').count(),2);
    assert.equal(await page.locator('.ar-product-tour,.ar-home-grid').count(),0);
    assert.equal(await page.locator('#site-back').isVisible(),false);
    await page.locator('#ar-theme-toggle').selectOption('dark');
    assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
    assert.equal(await page.locator('.ar-concept-panel').count(),3);
    assert.ok(await page.locator('.ar-concept-photo').first().isVisible());
    for(const route of ['home','learn','workspace','case/AR-3002/ledger','case/AR-3002/flow','qa','reviewer','progress','sar-lab','privacy','feedback','story','lesson/foundations-0']){
      await visit(route,name==='chromium');
      const x=await page.evaluate(()=>({canvas:getComputedStyle(document.querySelector('#view')).backgroundColor,nav:getComputedStyle(document.querySelector('.nav-shell')).backgroundColor,h:getComputedStyle(document.querySelector('#view h1')).color,theme:document.documentElement.dataset.theme,overflow:document.documentElement.scrollWidth-innerWidth}));
      assert.equal(x.theme,'dark',route);assert.equal(x.canvas,'rgb(8, 10, 26)',route);assert.equal(x.nav,route==='home'?'rgb(255, 255, 255)':x.canvas,route);assert.equal(x.h,route==='home'?'rgb(16, 19, 46)':'rgb(249, 250, 255)',route);assert.ok(x.overflow<=4,route);
      if(['home','workspace','case/AR-3002/ledger'].includes(route))await page.screenshot({path:path.join(OUT,name+'-dark-'+route.replace(/\//g,'-')+'.jpg'),type:'jpeg',quality:85});
    }
    await visit('case/AR-3002/ledger',false);
    assert.ok(await page.locator('#site-back').isVisible());
    assert.equal(await page.locator('#site-back').getAttribute('href'),'#workspace');
    assert.ok(await page.locator('.ar-home-nav-icon').isVisible());
    await page.locator('[data-evidence]').nth(15).check();
    await page.locator('#ar-theme-toggle').selectOption('light');
    assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
    assert.equal(await page.locator('[data-evidence-count]').innerText(),'1','Theme switch must preserve investigation state');
    assert.equal(await page.locator('[data-evidence]').nth(15).isChecked(),true);
    await page.locator('[data-evidence]').nth(15).uncheck();
    await page.setViewportSize({width:390,height:844});await visit('home',false);
    await page.locator('#ar-theme-toggle').selectOption('dark');await page.locator('.nav-toggle').click();
    assert.ok(await page.locator('.top-links').isVisible());assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
    await page.locator('.nav-toggle').click();
    await page.screenshot({path:path.join(OUT,name+'-dark-mobile.jpg'),type:'jpeg',quality:85});
    await page.locator('#ar-theme-toggle').selectOption('light');
    await page.setViewportSize({width:1440,height:900});
    const fresh=await context.newPage();try{await fresh.goto(BASE+'#home');await fresh.waitForSelector('.ar-home');assert.equal(await fresh.locator('html').getAttribute('data-theme'),'studio');}finally{await fresh.close();}
  });
  await check('keyboard skip and native case links',async()=>{
    await visit('workspace',false);const before=page.url();
    await page.locator('a.skip').focus();await page.keyboard.press('Enter');
    assert.equal(page.url(),before);assert.equal(await page.evaluate(()=>document.activeElement.id),'main');
    assert.equal(await page.locator('#queue-body tr[role=link]').count(),0);
    await page.locator('.ops-open-case').first().focus();await page.keyboard.press('Enter');
    await page.waitForURL(/#case\/AR-/);await page.waitForSelector('.case-source-record');
  });
  await check('quiz focus, lesson completion, local coach and ledger selection',async()=>{
    await visit('lesson/foundations-0',false);await page.locator('[data-complete]').click();
    await visit('quiz',false);await page.locator('[data-answer]').first().click();
    assert.equal(await page.evaluate(()=>document.activeElement.classList.contains('quiz-explain')),true);
    await page.locator('[data-quiz-next]').click();assert.equal(await page.evaluate(()=>document.activeElement.matches('.quiz-card h2')),true);
    await visit('case/AR-3002/ledger',false);await page.locator('[data-evidence]').nth(15).check();
    assert.equal(await page.locator('[data-evidence-count]').innerText(),'1');
    await page.locator('#ag-launcher').click();await page.locator('#analyst-attach').check();
    await page.locator('#analyst-input').fill('Total alert credits and debits');await page.locator('#analyst-send').click();await page.waitForSelector('.analyst-message.coach');
    assert.match(await page.locator('.analyst-message.coach').last().innerText(),/AR-3002/);await page.locator('#ag-close').click();
  });
  await check('responsive mobile routes, exports and clean homepage',async()=>{
    await page.setViewportSize({width:390,height:844});
    for(const route of ['home','learn','lesson/foundations-0','workspace','case/AR-3002/ledger','case/AR-3002/workpaper','sar-lab','qa','progress','privacy'])await visit(route,false);
    await visit('home',false);assert.equal(await page.locator('video,.ar-film-screen,.ar5-trace-svg').count(),0);assert.equal(await page.locator('#view').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 255, 255)');assert.ok(await page.evaluate(()=>{const r=document.querySelector('#home-title').getBoundingClientRect();return Math.abs(r.left+r.width/2-innerWidth/2)<3;}));
    await page.screenshot({path:path.join(OUT,name+'-home-mobile.jpg'),type:'jpeg',quality:80});
    await visit('progress',false);for(const fmt of ['pdf','csv']){const dl=page.waitForEvent('download');await page.locator('[data-performance-export="'+fmt+'"]').click();const file=await dl,body=fs.readFileSync(await file.path(),'utf8');assert.ok(fmt==='pdf'?body.startsWith('%PDF-1.4'):body.includes('record_type'));}
    await page.screenshot({path:path.join(OUT,name+'-progress-mobile.jpg'),type:'jpeg',quality:80});
  });
  await check('fresh visit, same-browser tab and refresh isolation',async()=>{
    await visit('workspace',false);
    assert.deepEqual(await page.locator('.desk-summary strong').allTextContents(),['40','39','1','0']);
    await page.evaluate(()=>{localStorage.setItem('tar-public-release-v2',JSON.stringify({casework:{'AR-3002':{assignee:'You',notes:'OLD PRIVATE DRAFT'}},lessons:{'foundations-0':true}}));});
    const other=await context.newPage();
    try{
      await other.goto(BASE+'#workspace',{waitUntil:'load'});
      await other.waitForSelector('.desk-summary');
      assert.deepEqual(await other.locator('.desk-summary strong').allTextContents(),['40','40','0','0']);
      await other.evaluate(()=>location.hash='#progress');await other.waitForSelector('#performance-days');
      assert.match(await other.locator('.metric').filter({hasText:'LESSONS / SESSION'}).innerText(),/0\/36/);
      assert.match(await other.locator('#view').innerText(),/No investigations submitted/);
      assert.deepEqual(await page.locator('.desk-summary strong').allTextContents(),['40','39','1','0']);
      await page.reload({waitUntil:'load'});await page.waitForSelector('.desk-summary');
      assert.deepEqual(await page.locator('.desk-summary strong').allTextContents(),['40','40','0','0']);
      assert.match(await page.evaluate(()=>localStorage.getItem('tar-public-release-v2')),/OLD PRIVATE DRAFT/);
      await visit('case/AR-3002/ledger',false);
      assert.equal(await page.locator('[data-evidence]:checked').count(),0);
      await page.locator('#ag-launcher').click();
      assert.equal(await page.locator('#analyst-load-local,.ag-local-setup,.ag-site-guide').count(),0);
      assert.equal(await page.evaluate(()=>Array.from(document.scripts).filter(x=>/analyst-ondevice|analyst-loader-ui/.test(x.src)).length),0);
      await page.locator('#analyst-attach').check();await page.locator('#analyst-input').fill('Total alert credits and debits');await page.locator('#analyst-input').press('Enter');
      await page.waitForSelector('.analyst-message.coach');assert.match(await page.locator('.analyst-message.coach .who').innerText(),/^ANALYST$/);
      await page.locator('#ag-close').click();await page.locator('#ag-launcher').click();assert.equal(await page.locator('.analyst-message').count(),0);await page.locator('#ag-close').click();
    }finally{await other.close();}
  });
  await check('cold reduced-motion home resource budget',async()=>{
    const fresh=await browser.newContext({ignoreHTTPSErrors:BASE.startsWith('https://127.0.0.1:'),viewport:{width:1440,height:900},reducedMotion:'reduce'});const p=await fresh.newPage();let localBytes=0;const pending=[];
    p.on('response',r=>{if(r.url().startsWith(BASE)&&r.ok())pending.push(r.body().then(b=>{localBytes+=b.length}).catch(()=>{}));});
    const start=Date.now();await p.goto(BASE+'#home',{waitUntil:'load'});await p.waitForSelector('#home-title');await Promise.allSettled(pending);
    report.performance={localBytes,loadMs:Date.now()-start,navigation:await p.evaluate(()=>{const n=performance.getEntriesByType('navigation')[0];return {domContentLoadedMs:n?.domContentLoadedEventEnd,loadEventMs:n?.loadEventEnd}}),budgetBytes:1500000,budgetMs:15000,scope:'cold local runner, decoded same-origin response bodies; excludes external fonts; no film'};
    assert.ok(localBytes<=1500000,'Initial resources exceed 1.5 MB');assert.ok(report.performance.loadMs<=15000,'Cold load exceeds 15s CI guardrail');
    await p.screenshot({path:path.join(OUT,name+'-home-desktop.jpg'),type:'jpeg',quality:80});await fresh.close();
  });
  if(name==='chromium'){
    const urls=[...external];let cursor=0;await Promise.all(Array.from({length:4},async()=>{while(cursor<urls.length){const url=urls[cursor++];try{const res=await context.request.get(url,{timeout:12000,maxRedirects:5,failOnStatusCode:false});report.externalLinks.push({url,status:res.status(),finalUrl:res.url(),result:res.ok()?'reachable':[404,410].includes(res.status())?'broken':'unverified'});}catch(e){report.externalLinks.push({url,result:'unverified',error:String(e).slice(0,250)});}}}));
  }
 }finally{await browser.close();fs.writeFileSync(path.join(OUT,name+'-report.json'),JSON.stringify(report,null,2));console.log('RELEASE_QA',JSON.stringify({engine:name,version:report.version,routes:report.routes.length,checks:report.checks,accessibilityViolations:report.accessibility.reduce((n,x)=>n+x.violations.length,0),external:report.externalLinks.map(x=>({url:x.url,result:x.result,status:x.status})),performance:report.performance,initialization:report.initialization,errors:report.errors}));}
 if(report.checks.some(x=>x.status==='failed')||report.errors.length||report.externalLinks.some(x=>x.result==='broken')||report.accessibility.some(a=>a.violations.some(v=>['critical','serious'].includes(v.impact))))process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
