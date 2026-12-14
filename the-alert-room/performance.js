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
 const incomplete=lessons.find(c=>c.complete<c.total);if(incomplete)recommendations.push({title:'Continue '+incomplete.name,detail:incomplete.complete+' of '+incomplete.total+' lessons marked complete (all time).',route:'#course/'+incomplete.id});
 if(!quiz.length||quizPct<80)recommendations.push({title:'Practice knowledge checks',detail:quiz.length?'Recorded accuracy is '+quizPct+'% in this period. Review missed questions.':'No completed quiz sessions in this period.',route:'#quiz'});
 if(!sar.length||sar.at(-1).correct<sar.at(-1).total)recommendations.push({title:'Reconcile a fictional SAR draft',detail:sar.length?'Review the SAR assessment criteria and correct evidence gaps.':'No completed SAR assessments in this period.',route:'#sar-lab'});
 if(!recommendations.length)recommendations.push({title:'Try a different case typology',detail:'Broaden practice across the investigation queue; these training scores are not professional certification.',route:'#workspace'});
 return {now,days,from,kind,lessons,completed:completed.length,lessonTotal:courseKeys.size,learnedInPeriod,undatedLessons:completed.length-dated.length,allReviewed:allCaseIds.size,caseTotal:cases.length,activeCases:activeCases.length,reviewMinutes:Math.round(timing/60000),reviews,current,legacyCount:reviews.length-current.length,uniqueReviewed:latestByCase.size,average:mean(current.map(r=>r.score)),passRate:percent(current.filter(r=>r.outcome==='passed').length,current.length),dimensions,quiz,sar,quizPct,recommendations,kinds:[...new Set(cases.map(c=>c.kind))]};
}
function csv(m){
 const rows=[['record_type','date_utc','case_or_track','cycle','score_or_correct','maximum','outcome','rubric_version','scope'],['summary','','lessons','',''+m.completed,m.lessonTotal,'','','all time'],['summary','','dated_lesson_completions','',''+m.learnedInPeriod,'','','',m.days?m.days+' days':'all time'],['summary','','undated_lesson_completions','',m.undatedLessons,'','','','all time'],['summary','','case_review_minutes','',m.reviewMinutes,'','','','all time cumulative'],['summary','','current_qa_average','',m.average??'',100,'','evidence-v3','selected period and typology']];
 for(const x of m.lessons)rows.push(['lesson_module','',x.id,'',x.complete,x.total,'','','all time']);
 for(const x of m.reviews)rows.push(['qa',date(x.created),x.caseId,x.cycle,x.score,100,x.outcome,x.version,x.kind]);
 for(const x of m.quiz)rows.push(['quiz',date(x.at),x.track,'',x.correct,x.total,'',x.version,'selected period']);
 for(const x of m.sar)rows.push(['sar',date(x.at),'fictional lab','',x.correct,x.total,'',x.version,'selected period']);
 for(const x of m.dimensions)rows.push(['competency','',x.label,'',x.percent??'',100,'sample '+x.sample,'evidence-v3','latest per case in selection']);
 const cell=x=>'"'+String(x??'').replace(/^[\s\u0000-\u001f]*[=+\-@]/,s=>"'"+s).replace(/"/g,'""')+'"';
 return rows.map(r=>r.map(cell).join(',')).join('\r\n');
}
root.AR_PERFORMANCE=Object.freeze({calculate,csv});
})(typeof window==='object'?window:globalThis);
