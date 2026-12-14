/* Local-only performance metrics. No network, notes, narratives or customer data. */
(function(root){'use strict';
const labels=['Disposition and evidence fit','Ledger evidence accuracy','Case-specific analysis','Workpaper completeness','Chronology and coverage','Uncertainty and next action'],max=[25,20,20,15,10,10];
const list=x=>Array.isArray(x)?x:[], valid=(v,lo,hi)=>typeof v==='number'&&Number.isFinite(v)&&v>=lo&&v<=hi;
const percent=(n,d)=>d?Math.round(n/d*100):null;
const mean=a=>a.length?Math.round(a.reduce((s,x)=>s+x,0)/a.length*10)/10:null;
const date=t=>new Date(t).toISOString().slice(0,10);
function calculate(state,courses,cases,options={}){
 const now=options.now??Date.now(),days=[7,30,90].includes(options.days)?options.days:0,from=days?now-days*86400000:0,kind=options.kind||'all';
 const courseKeys=new Set(courses.flatMap(c=>c.lessons.map((_,i)=>c.id+'-'+i))),caseMap=new Map(cases.map(c=>[c.id,c]));
 const known=(t)=>valid(t,1,now),within=t=>known(t)&&t>=from;
 const lessons=courses.map(c=>({id:c.id,name:c.name,total:c.lessons.length,complete:c.lessons.filter((_,i)=>state.lessons?.[c.id+'-'+i]===true).length}));
 const completed=[...courseKeys].filter(k=>state.lessons?.[k]===true);
 const dated=completed.filter(k=>known(state.lessonDates?.[k]));
 const learnedInPeriod=dated.filter(k=>within(state.lessonDates[k])).length;
 const allReviews=list(state.submissions).filter(r=>r&&caseMap.has(r.caseId)&&known(r.created)&&valid(r.score,0,100)&&['passed','returned'].includes(r.outcome));
 const filtered=allReviews.filter(r=>within(r.created)&&(kind==='all'||caseMap.get(r.caseId).kind===kind)).sort((a,b)=>a.created-b.created);
 const reviews=filtered.map(r=>({id:String(r.id||''),caseId:r.caseId,kind:caseMap.get(r.caseId).kind,created:r.created,cycle:valid(r.cycle,1,100000)?r.cycle:1,score:r.score,outcome:r.outcome,version:r.review?.version==='evidence-v3'?'evidence-v3':'legacy',scores:list(r.review?.scores).slice(0,6),reviewMs:valid(r.reviewMs,0,Number.MAX_SAFE_INTEGER)?r.reviewMs:null}));
 const current=reviews.filter(r=>r.version==='evidence-v3'),latestByCase=new Map();for(const r of reviews)latestByCase.set(r.caseId,r);
 const latestCurrent=new Map();for(const r of current)latestCurrent.set(r.caseId,r);
 const dimensions=labels.map((label,i)=>{const sample=[...latestCurrent.values()].filter(r=>valid(r.scores[i],0,max[i]));return {label,percent:mean(sample.map(r=>r.scores[i]/max[i]*100)),sample:sample.length}});
 const quiz=list(state.quizHistory).filter(x=>x&&within(x.at)&&valid(x.total,1,10000)&&valid(x.correct,0,x.total)).map(x=>({at:x.at,correct:x.correct,total:x.total,track:courses.some(c=>c.id===x.track)?x.track:'all',version:x.revision==='2026-12-13'?'2026-12-13':'legacy'}));
 const sar=list(state.sarHistory).filter(x=>x&&within(x.at)&&valid(x.total,1,10000)&&valid(x.correct,0,x.total)).map(x=>({at:x.at,correct:x.correct,total:x.total,version:x.revision==='sar-practice-v1'?'sar-practice-v1':'legacy'}));
 const quizPct=percent(quiz.reduce((s,x)=>s+x.correct,0),quiz.reduce((s,x)=>s+x.total,0));
 const allCaseIds=new Set(allReviews.map(r=>r.caseId)),activeCases=cases.filter(c=>{const d=state.casework?.[c.id];return d&&typeof d==='object'&&(d.status!=='new'||d.notes||d.narrative||d.evidence?.length||d.reviewMs>0)});
 const timing=activeCases.map(c=>state.casework[c.id].reviewMs).filter(n=>valid(n,0,Number.MAX_SAFE_INTEGER)).reduce((s,n)=>s+n,0);
 const recommendations=[];
 const weakest=dimensions.filter(d=>d.percent!==null).sort((a,b)=>a.percent-b.percent)[0];
 if(weakest&&weakest.percent<80)recommendations.push({title:'Improve '+weakest.label.toLowerCase(),detail:'Latest current-rubric submissions per case average '+weakest.percent+'% across '+weakest.sample+' case(s). Review the relevant QA findings and revise.',route:'#qa'});
 if(!current.length)recommendations.push({title:'Establish a QA baseline',detail:'Submit a fictional investigation under the current rubric before comparing competency scores.',route:'#workspace'});
 const incomplete=lessons.find(c=>c.complete<c.total);if(incomplete)recommendations.push({title:'Continue '+incomplete.name,detail:incomplete.complete+' of '+incomplete.total+' lessons marked complete (this session).',route:'#course/'+incomplete.id});
 if(!quiz.length||quizPct<80)recommendations.push({title:'Practice knowledge checks',detail:quiz.length?'Recorded accuracy is '+quizPct+'% in this period. Review missed questions.':'No completed quiz sessions in this period.',route:'#quiz'});
 if(!sar.length||sar.at(-1).correct<sar.at(-1).total)recommendations.push({title:'Reconcile a fictional SAR draft',detail:sar.length?'Review the SAR assessment criteria and correct evidence gaps.':'No completed SAR assessments in this period.',route:'#sar-lab'});
 if(!recommendations.length)recommendations.push({title:'Try a different case typology',detail:'Broaden practice across the investigation queue; these training scores are not professional certification.',route:'#workspace'});
 return {now,days,from,kind,lessons,completed:completed.length,lessonTotal:courseKeys.size,learnedInPeriod,undatedLessons:completed.length-dated.length,allReviewed:allCaseIds.size,caseTotal:cases.length,activeCases:activeCases.length,reviewMinutes:Math.round(timing/60000),reviews,current,legacyCount:reviews.length-current.length,uniqueReviewed:latestByCase.size,average:mean(current.map(r=>r.score)),passRate:percent(current.filter(r=>r.outcome==='passed').length,current.length),dimensions,quiz,sar,quizPct,recommendations,kinds:[...new Set(cases.map(c=>c.kind))]};
}
function csv(m){
 const rows=[['record_type','date_utc','case_or_track','cycle','score_or_correct','maximum','outcome','rubric_version','scope'],['summary','','lessons','',''+m.completed,m.lessonTotal,'','','this session'],['summary','','dated_lesson_completions','',''+m.learnedInPeriod,'','','',m.days?m.days+' days':'this session'],['summary','','undated_lesson_completions','',m.undatedLessons,'','','','this session'],['summary','','case_review_minutes','',m.reviewMinutes,'','','','this session cumulative'],['summary','','current_qa_average','',m.average??'',100,'','evidence-v3','selected period and typology']];
 for(const x of m.lessons)rows.push(['lesson_module','',x.id,'',x.complete,x.total,'','','this session']);
 for(const x of m.reviews)rows.push(['qa',date(x.created),x.caseId,x.cycle,x.score,100,x.outcome,x.version,x.kind]);
 for(const x of m.quiz)rows.push(['quiz',date(x.at),x.track,'',x.correct,x.total,'',x.version,'selected period']);
 for(const x of m.sar)rows.push(['sar',date(x.at),'fictional lab','',x.correct,x.total,'',x.version,'selected period']);
 for(const x of m.dimensions)rows.push(['competency','',x.label,'',x.percent??'',100,'sample '+x.sample,'evidence-v3','latest per case in selection']);
 const cell=x=>'"'+String(x??'').replace(/^[\s\u0000-\u001f]*[=+\-@]/,s=>"'"+s).replace(/"/g,'""')+'"';
 return rows.map(r=>r.map(cell).join(',')).join('\r\n');
}

/* Small dependency-free PDF writer. Standard Helvetica; ASCII-only streams and byte offsets. */
function pdf(m){
 const pages=[];let commands=[],y=700;
 const ascii=s=>String(s??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[–—]/g,'-').replace(/[^\x20-\x7e]/g,'?');
 const esc=s=>ascii(s).replace(/([\\()])/g,'\\$1');
 const txt=(x,y,s,size=10,bold=false,color='0.12 0.13 0.15')=>commands.push(color+' rg BT /'+(bold?'F2':'F1')+' '+size+' Tf '+x+' '+y+' Td ('+esc(s)+') Tj ET');
 const rect=(x,y,w,h,c)=>commands.push(c+' rg '+x+' '+y+' '+w+' '+h+' re f');
 const line=(s,size=10,bold=false)=>{if(y<60)next();txt(44,y,s,size,bold);y-=size+7;};
 function next(){
  if(commands.length){txt(44,28,'Independent fictional practice | No certification or employer KPI',8,false);txt(530,28,String(pages.length+1),8);pages.push(commands.join('\n'));}
  commands=[];rect(0,728,612,64,'0.063 0.063 0.063');txt(44,766,'THE ALERT ROOM',12,true,'0.486 1 0.769');txt(44,744,'Practice performance report',17,true,'1 1 1');y=704;
 }
 function wrap(s){let words=ascii(s).split(/\s+/),row='';for(const w of words){if((row+' '+w).length>88){line(row);row=w;}else row+=(row?' ':'')+w;}if(row)line(row);}
 function heading(s){if(y<100)next();y-=9;line(s,13,true);}
 const p=n=>n===null?'Not yet measured':n+'%';
 next();line('Generated '+date(m.now)+' UTC | '+(m.days?'Last '+m.days+' days':'Current session'),10);wrap('QA typology: '+m.kind+'. Date and typology filters apply to QA; quiz/SAR use date only; learning totals and active review time are session-wide.');
 heading('01 / Performance summary');line('Lessons completed: '+m.completed+' / '+m.lessonTotal+' (this session)');line('Dated lesson completions in period: '+m.learnedInPeriod+' | Undated: '+m.undatedLessons);
 line('Reviewed cases in selection: '+m.uniqueReviewed+' | QA attempts: '+m.reviews.length);
 line('Current-rubric QA average: '+(m.average===null?'Not yet measured':m.average+'/100')+' | Pass rate: '+p(m.passRate));line('Legacy rubric attempts excluded from averages: '+m.legacyCount);
 line('Quiz accuracy: '+p(m.quizPct)+' | Quiz sessions: '+m.quiz.length+' | SAR attempts: '+m.sar.length);
 line('Recorded active review minutes: '+m.reviewMinutes+' (this session, cumulative)');
 heading('02 / Learning modules');for(const c of m.lessons)line(c.name+': '+c.complete+' / '+c.total);
 heading('03 / Competency indicators');wrap('Latest current-rubric attempt per case within selection. Sample sizes are shown; automated scores do not establish professional competence.');
 for(const d of m.dimensions){if(y<80)next();line(d.label+' | '+p(d.percent)+' | n='+d.sample);if(d.percent!==null){rect(44,y,524,5,'0.88 0.90 0.89');rect(44,y,524*d.percent/100,5,'0.027 0.365 0.263');y-=13;}}
 heading('04 / Development recommendations');for(const r of m.recommendations){line(r.title,10,true);wrap(r.detail);}
 heading('05 / Investigation history (all attempts in selection)');if(!m.reviews.length)line('No recorded QA submissions in this selection.');
 for(const r of m.reviews){if(y<78)next();line(date(r.created)+' | '+r.caseId+' | Cycle '+r.cycle+' | '+r.score+'/100 | '+r.outcome+' | '+r.version);}
 heading('06 / Assessment history');for(const q of m.quiz)line(date(q.at)+' | Quiz '+q.track+' | '+q.correct+'/'+q.total+' | '+q.version);for(const q of m.sar)line(date(q.at)+' | SAR lab | '+q.correct+'/'+q.total+' | '+q.version);if(!m.quiz.length&&!m.sar.length)line('No recorded assessment sessions in this period.');
 heading('Method and privacy');wrap('Current-session educational records only. No narratives, notes, customer identifiers, transaction details, source documents or manual reviewer comments are included. Legacy scores are displayed separately. No external service is used. Activity is not restored after refresh or a new visit.');
 next();
 const objects=['','<< /Type /Catalog /Pages 2 0 R >>','', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'];
 const ids=[];for(const stream of pages){const id=objects.length;ids.push(id+' 0 R');objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+(id+1)+' 0 R >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream');}
 objects[2]='<< /Type /Pages /Kids ['+ids.join(' ')+'] /Count '+ids.length+' >>';
 let out='%PDF-1.4\n',offsets=[0];for(let i=1;i<objects.length;i++){offsets.push(out.length);out+=i+' 0 obj\n'+objects[i]+'\nendobj\n';}const xref=out.length;out+='xref\n0 '+objects.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+objects.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';return out;
}

root.AR_PERFORMANCE=Object.freeze({calculate,csv,pdf});
})(typeof window==='object'?window:globalThis);
