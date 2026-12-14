const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const window={};const load=f=>vm.runInNewContext(fs.readFileSync(path.join(__dirname,f),'utf8'),{window});
load('data.js');const prior=JSON.stringify(window.AR_COURSES.map(c=>c.lessons)),priorQuestions=JSON.stringify(window.AR_QUESTIONS);load('academy-curriculum.js');load('sar-lab.js');
test('append-only curriculum preserves 18 prior lessons and 31 original questions',()=>{
 assert.equal(window.AR_COURSES.length,6);
 assert.equal(JSON.stringify(window.AR_COURSES.map(c=>c.lessons.slice(0,3))),prior);
 assert.equal(JSON.stringify(window.AR_QUESTIONS.slice(0,31)),priorQuestions);
 assert.equal(window.AR_COURSES.reduce((n,c)=>n+c.lessons.length,0),36);
 assert.equal(window.AR_QUESTIONS.length,49);
});
test('all lessons have level and official source references; questions have supported answers',()=>{
 const a=window.AR_ACADEMY;
 for(const c of window.AR_COURSES){assert.ok(c.level);assert.equal(c.lessons.length,6);for(let i=0;i<c.lessons.length;i++){const m=a.meta[c.id+'-'+i];assert.ok(m.refs.length);for(const ref of m.refs)assert.ok(a.sources[ref],ref);}}
 for(const [name,url] of Object.values(a.sources)){assert.ok(name.length>5);assert.match(url,/^https:\/\/(?:www\.)?(?:fincen\.gov|govinfo\.gov|federalreserve\.gov|bsaaml\.ffiec\.gov|ofac\.treasury\.gov)\//);}
 for(const q of window.AR_QUESTIONS){assert.ok(q[1][q[2]]);assert.ok(q[3]);assert.ok(window.AR_COURSES.some(c=>c.id===q[4]));if(q[5])assert.ok(a.sources[q[5]]);}
});
const lab=window.AR_SAR_LAB,c=lab.scenario(),ledger=window.AR_CASES.find(x=>x.id===c.id).transactions;
const incoming=ledger.filter(t=>t.scope==='alert'&&t.note==='Third-party receipt'),outgoing=ledger.filter(t=>t.scope==='alert'&&t.note==='Outgoing settlement');
const fixture=()=>({subject:c.customer,first:c.first,last:c.last,incoming:String(incoming.reduce((s,t)=>s+t.amount,0)),outgoing:String(outgoing.reduce((s,t)=>s+t.amount,0)),ids:[...incoming,...outgoing].map(t=>t.id),docs:c.documents.map(d=>d.id),due:'2026-11-26',decision:'refer',followup:'confidential',narrative:'The fictional customer received third party payments including '+incoming[0].id+' and sent funds in settlement '+outgoing[0].id+'. The commercial basis remains unresolved and the supporting source records require review. The authorized reviewer should assess the observed activity and determine the next action without presuming criminal intent.'});
test('SAR lab validates actual ledger facts and hypothetical date',()=>{
 assert.equal(c.rows.length,9);assert.equal(c.requiredIds.length,5);assert.equal(c.due,'2026-11-26');
 const r=lab.score(fixture());assert.equal(r.correct,9,JSON.stringify(r));assert.equal(r.total,9);assert.equal(r.passed,true);
});
test('invalid amount, irrelevant evidence, missing documents, dates and disclosure fail',()=>{
 for(const mutate of [d=>d.incoming='1',d=>d.outgoing='0',d=>d.ids.push('TX-99999'),d=>d.ids.pop(),d=>d.docs.pop(),d=>d.due='2026-12-01',d=>d.decision='file',d=>d.followup='notify',d=>d.narrative+=' TX-999999',d=>d.subject='wrong',d=>d.first='1900-01-01',d=>d.narrative='too short']){
 const d=fixture();mutate(d);assert.equal(lab.score(d).passed,false);}
 assert.equal(lab.score({}).correct,0);
});
