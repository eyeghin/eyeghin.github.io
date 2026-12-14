const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const window={};for(const f of ['data.js','analyst-context.js','analyst-coach.js'])vm.runInNewContext(fs.readFileSync(path.join(__dirname,f),'utf8'),{window,TextEncoder});
const context=window.AR_ANALYST_CONTEXT,coach=window.AR_CASE_COACH;
test('all 40 canonical contexts are bounded valid JSON and contain no reference answers or saved drafts',()=>{
 for(const c of window.AR_CASES){
 const full=context.snapshot(c.id);assert.equal(full.transactions.length,24);assert.equal(full.documents.length,2);
 assert.ok(!('why' in full)&&!('outcome' in full)&&!('narrative' in full));
 for(const budget of [12000,6000]){
 const packed=context.compact(c.id,budget);assert.ok(packed,c.id);assert.ok(Buffer.byteLength(packed)<=budget);
 const parsed=JSON.parse(packed);assert.equal(parsed.id,c.id);assert.equal(parsed.rows.filter(r=>r[8]==='alert').length,9);
 assert.equal(parsed.rows.length+parsed.omittedHistoricalRecords,24);assert.equal(parsed.documents.length,2);
 }
 assert.equal(context.compact(c.id,20),'');
 }
 assert.equal(context.snapshot('AR-9999'),null);
});
test('real local case coach computes totals, retrieves exact transaction and documents and rejects absent IDs',()=>{
 const c=context.snapshot('AR-3002'),shared=JSON.stringify(c),t=c.transactions[15],fmt=n=>'$'+n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
 const result=coach.respond('What are total credits and debits in the alert?',shared);
 const rows=c.transactions.filter(x=>x.scope==='alert');
 for(const dir of ['Credit','Debit'])assert.ok(result.includes(fmt(rows.filter(x=>x.direction===dir).reduce((n,x)=>n+x.amount,0))));
 const lookup=coach.respond('Explain '+t.id,shared);assert.ok(lookup.includes(t.id)&&lookup.includes(fmt(t.amount))&&lookup.includes(t.date));
 assert.match(coach.respond('Find TX-999999',shared),/not present/);
 const doc=coach.respond('Show supporting documents',shared);for(const d of c.documents)assert.ok(doc.includes(d.id)&&doc.includes(d.status));
 assert.ok(!coach.respond('Summarize alert','').includes(t.id));
});
test('case coach computes a different answer for different cases, and scope totals match independently',()=>{
 for(const c of window.AR_CASES){const s=context.snapshot(c.id),answer=coach.respond('Total alert credits and debits',JSON.stringify(s));assert.ok(answer.includes(c.id));const fmt=n=>'$'+n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});for(const dir of ['Credit','Debit'])assert.ok(answer.includes(fmt(c.transactions.filter(t=>t.scope==='alert'&&t.direction===dir).reduce((n,t)=>n+t.amount,0))),c.id);}
});

test('Analyst follow-ups honor the new ledger scope and short educational topics',()=>{
 const shared=JSON.stringify(context.snapshot('AR-3002'));
 const question=coach.followUp('What about historical transactions?','Total alert credits and debits');
 assert.match(coach.respond(question,shared),/history scope: 15 records/);
 assert.equal(coach.followUp('What about supporting documents?','Total alert credits and debits'),'What about supporting documents?');
 assert.match(coach.respond('What is CDD?',''),/CDD establishes expected activity and risk/);
 assert.match(coach.respond('What does QA assess?',''),/QA checks whether your decision follows from the evidence/);
});
