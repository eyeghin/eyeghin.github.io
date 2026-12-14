/* Treat browser storage as untrusted data; preserve valid practice records. */
(function(root){'use strict';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x),arr=x=>Array.isArray(x)?x:[],str=(v,n=7000)=>typeof v==='string'?v.slice(0,n):'',num=(v,lo,hi,fallback=0)=>typeof v==='number'&&Number.isFinite(v)&&v>=lo&&v<=hi?v:fallback;
const timestamp=v=>num(v,1,8640000000000000),scores=x=>[25,20,20,15,10,10].map((m,i)=>num(arr(x)[i],0,m));
const fields=['notes','context','rfi','narrative','decision','claims','sourceRefs','assessment','gap','nextAction','rationale','group0','group1','group2'];
function restore(raw,base,courses,cases){
 if(!obj(raw))return base;
 const out={...base,lessons:{},lessonDates:{},notes:{},casework:{},submissions:[],quizHistory:[],sarHistory:[]};
 const allowedCases=new Map(cases.map(c=>[c.id,c]));
 for(const c of courses)for(let i=0;i<c.lessons.length;i++){const key=c.id+'-'+i;if(raw.lessons?.[key]===true){out.lessons[key]=true;const t=timestamp(raw.lessonDates?.[key]);if(t)out.lessonDates[key]=t;}if(typeof raw.notes?.[key]==='string')out.notes[key]=str(raw.notes[key],3000);}
 const assess=(a,limit)=>arr(a).slice(-limit).filter(x=>obj(x)&&timestamp(x.at)&&Number.isInteger(x.total)&&x.total>0&&x.total<=10000&&Number.isInteger(x.correct)&&x.correct>=0&&x.correct<=x.total).map(x=>({at:x.at,correct:x.correct,total:x.total,track:str(x.track,80),revision:str(x.revision,80),missed:arr(x.missed).filter(Number.isInteger).slice(0,1000)}));
 out.quizHistory=assess(raw.quizHistory,100);out.sarHistory=assess(raw.sarHistory,100);
 const ids=(x,allowed)=>[...new Set(arr(x).filter(v=>allowed.has(v)))];
 for(const [id,c] of allowedCases){const d=raw.casework?.[id];if(!obj(d))continue;const clean={};for(const k of fields)clean[k]=str(d[k]);
 const tx=new Set(c.transactions.map(t=>t.id));clean.evidence=ids(d.evidence,tx);clean.checks={kyc:d.checks?.kyc===true,ledger:d.checks?.ledger===true,flows:d.checks?.flows===true};clean.status=['new','active','in-review','passed','returned'].includes(d.status)?d.status:'new';clean.started=timestamp(d.started)||Date.now();clean.reviewMs=num(d.reviewMs,0,Number.MAX_SAFE_INTEGER);if(d.assignee)clean.assignee='You';clean.audit=arr(d.audit).slice(-200).filter(x=>obj(x)&&timestamp(x.at)).map(x=>({at:x.at,action:str(x.action,300)}));out.casework[id]=clean;}
 for(const r of arr(raw.submissions).slice(-300)){if(!obj(r)||!allowedCases.has(r.caseId)||!/^QA-[A-Za-z0-9-]{1,100}$/.test(r.id)||!timestamp(r.created)||!['passed','returned'].includes(r.outcome)||!Number.isFinite(r.score)||r.score<0||r.score>100)continue;
 const c=allowedCases.get(r.caseId),tx=new Set(c.transactions.map(t=>t.id)),docs=new Set(c.documents.map(d=>d.id)),v=obj(r.review)?r.review:{},clean={id:r.id,caseId:r.caseId,created:r.created,cycle:num(r.cycle,1,100000,1),reviewMs:num(r.reviewMs,0,Number.MAX_SAFE_INTEGER),score:r.score,outcome:r.outcome,evidence:ids(r.evidence,tx)};
 for(const k of fields)clean[k]=str(r[k]);
 clean.review={version:v.version==='evidence-v3'?'evidence-v3':undefined,labels:arr(v.labels).length===6?arr(v.labels).map(x=>str(x,100)):undefined,scores:scores(v.scores),max:[25,20,20,15,10,10],total:num(v.total,0,100,r.score),passed:v.passed===true,findings:arr(v.findings).filter(x=>Array.isArray(x)&&x.length>=2).slice(0,100).map(x=>[str(x[0],200),str(x[1],5000)]),expected:['close','rfi','escalate'].includes(v.expected)?v.expected:'',reason:str(v.reason),citations:num(v.citations,0,24),verifiedIds:ids(v.verifiedIds,tx),linkedDocs:ids(v.linkedDocs,docs),alternative:v.alternative===true,historyCount:num(v.historyCount,0,24),alertCount:num(v.alertCount,0,24),groupTotals:arr(v.groupTotals).filter(obj).slice(0,3).map(g=>({name:str(g.name,100),expected:num(g.expected,0,Number.MAX_SAFE_INTEGER),correct:g.correct===true}))};
 if(obj(r.manual))clean.manual={scores:scores(r.manual.scores),total:num(r.manual.total,0,100),comments:str(r.manual.comments,3500),result:['approve','return'].includes(r.manual.result)?r.manual.result:'return',date:timestamp(r.manual.date),method:'same-browser-reviewer-practice'};
 out.submissions.push(clean);}
 out.session=num(raw.session,1,100000,1);return out;
}
root.AR_STORAGE=Object.freeze({restore});
})(typeof window==='object'?window:globalThis);
