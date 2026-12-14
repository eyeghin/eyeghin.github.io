const {test}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const window={};
for(const file of ['data.js','qa-engine.js'])vm.runInNewContext(fs.readFileSync(path.join(__dirname,file),'utf8'),{window});
const {AR_QA:qa,AR_CASES:cases}=window;
const fixtures={
 'Rapid P2P pass-through':['unverified','purpose',['escalate','rfi'],[t=>t.direction==='Credit'&&t.method==='P2P',t=>t.direction==='Debit']],
 'Weekend ticket collections':['reconciled','verification',['close','rfi'],[t=>t.note==='Ticket order',t=>t.direction==='Debit']],
 'New-beneficiary wire':['security','authorization',['rfi','escalate'],[t=>t.method==='Wire'&&t.direction==='Debit',t=>t.method!=='Wire']],
 'Business cash deposits':['reconciled','verification',['close','rfi'],[t=>t.method==='Cash deposit',t=>t.direction==='Debit']],
 'Dormant account reactivation':['unverified','purpose',['rfi','escalate'],[t=>t.scope==='history',t=>t.scope==='alert'&&t.direction==='Credit',t=>t.scope==='alert'&&t.direction==='Debit']],
 'Third-party settlements':['unverified','purpose',['escalate','rfi'],[t=>t.note==='Third-party receipt',t=>t.note==='Outgoing settlement']],
 'Payroll correction batch':['reconciled','verification',['close','rfi'],[t=>t.note==='Returned payroll item',t=>t.note==='Corrected payroll funding']],
 'Refund destination changes':['unverified','authorization',['rfi','escalate'],[t=>t.note==='Changed destination',t=>t.note==='Original payment refund'||t.note==='Sales settlement']]
};
function fixture(c,decision=c.outcome){
 const [assessment,gap,,filters]=fixtures[c.kind],rows=c.transactions,ids=rows.map(t=>t.id),sourceRefs=c.documents.map(d=>d.id).join(' ');
 const d={decision,evidence:ids,claims:rows.map(t=>[t.id,t.date,t.amount,t.direction].join(' | ')).join('\n'),sourceRefs,assessment,gap,nextAction:decision,
 context:'Review the fictional customer baseline and payment activity against the account purpose and relevant supporting records.',
 narrative:'The reviewed transactions '+ids.join(' ')+' provide a chronology of fictional payments. Compare the documented activity with the known customer profile and identify the evidence supporting the proposed next step.',
 rationale:'The cited records '+ids[0]+' and '+ids[15]+' support a review of baseline activity and material changes, while the source limitations require attention.',
 rfi:'Confirm the source records and relevant payment purpose before making any final determination.'};
 filters.forEach((fn,i)=>d['group'+i]=String(rows.filter(t=>fn(t)&&(c.kind==='Dormant account reactivation'||t.scope==='alert')).reduce((s,t)=>s+t.amount,0)));
 return d;
}
test('all 40 cases accept reference and permitted alternative when structured evidence reconciles',()=>{
 for(const c of cases){for(const decision of fixtures[c.kind][2]){
  const r=qa.score(c,fixture(c,decision));assert.equal(r.passed,true,c.id+' '+decision+' '+JSON.stringify(r.findings));assert.equal(r.alternative,decision!==c.outcome);assert.equal(r.total,100);assert.equal(r.scores.length,6);
 }}
});
test('all 40 reject unsupported dispositions even with otherwise perfect claims',()=>{
 for(const c of cases){const decision=['close','rfi','escalate'].find(x=>!fixtures[c.kind][2].includes(x));assert.equal(qa.score(c,fixture(c,decision)).passed,false,c.id);}
});
const c=cases.find(x=>x.kind==='Weekend ticket collections');
test('wrong amount, date, direction, unknown IDs, duplicate claims and uncited claims fail',()=>{
 const t=c.transactions[0];
 for(const mutate of [
  d=>d.claims=d.claims.replace(t.date,'1900-01-01'),
  d=>d.claims=d.claims.replace('| '+t.amount+' |','| 999999999 |'),
  d=>d.claims=d.claims.replace('| '+t.direction,'| '+(t.direction==='Credit'?'Debit':'Credit')),
  d=>d.narrative+=' TX-999999',
  d=>d.rationale+=' TX-999999',
  d=>d.claims+='\n'+d.claims.split('\n')[0],
  d=>d.narrative=d.narrative.replace(t.id,'omitted'),
  d=>d.evidence=d.evidence.slice(1),
  d=>d.sourceRefs+=' AR-9999-DOC-99'
 ]){const d=fixture(c);mutate(d);assert.equal(qa.score(c,d).passed,false);}
});
test('inaccurate totals, missing source, contradictory next action and unsupported assessment fail',()=>{
 for(const mutate of [d=>d.group0='1',d=>d.sourceRefs='',d=>d.nextAction='escalate',d=>d.assessment='proven',d=>d.gap='none',d=>d.rationale='No evidence',d=>d.rfi='none']){
  const d=fixture(c);mutate(d);assert.equal(qa.score(c,d).passed,false);
 }
});
test('historical-only claims cannot satisfy alert coverage',()=>{
 const d=fixture(c),rows=c.transactions.filter(t=>t.scope==='history');
 d.evidence=rows.map(t=>t.id);d.claims=rows.map(t=>[t.id,t.date,t.amount,t.direction].join(' | ')).join('\n');d.narrative=d.evidence.join(' ')+' '+d.context;
 const result=qa.score(c,d);assert.equal(result.passed,false);assert.ok(result.findings.some(x=>x[0]==='Alert-window coverage'));
});
test('three correct but one-sided alert claims cannot satisfy material coverage',()=>{
 const d=fixture(c),rows=c.transactions.filter(t=>t.scope==='alert'&&t.note==='Ticket order').slice(0,3);
 d.evidence=rows.map(t=>t.id);d.claims=rows.map(t=>[t.id,t.date,t.amount,t.direction].join(' | ')).join('\n');d.narrative=d.evidence.join(' ')+' '+d.context;d.rationale='The selected evidence '+d.evidence[0]+' supports consideration of an alternative explanation and next step.';
 const result=qa.score(c,d);assert.equal(result.passed,false);assert.ok(result.criteria.missing.includes('event expenses'));
});
