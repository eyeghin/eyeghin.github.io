// Opt-in, potentially billable private smoke test. No deployment.
import assert from 'node:assert/strict';
import worker from './src/index.mjs';
const key=process.env.OPENAI_API_KEY,token=crypto.randomUUID()+crypto.randomUUID();
if(!key){console.error('Set OPENAI_API_KEY in the private runtime environment. No request made.');process.exit(2);}
const c=globalThis.AR_ANALYST_CONTEXT.snapshot('AR-3002'),t=c.transactions.find(x=>x.scope==='alert');
const question='In the fictional attached case, identify the amount in USD and date of '+t.id+'. Cite only that transaction ID, its amount and ISO date.';
const res=await worker.fetch(new Request('https://private-smoke.invalid/chat',{method:'POST',headers:{origin:'https://eyeghin.github.io','content-type':'application/json',authorization:'Bearer '+token},body:JSON.stringify({messages:[{role:'user',content:question}],caseId:c.id,revision:c.revision})}),{HOSTED_ENABLED:'true',HOSTED_ACCESS_TOKEN:token,GLOBAL_RATE_LIMITER:{limit:async()=>({success:true})},OPENAI_API_KEY:key,OPENAI_MODEL:process.env.OPENAI_MODEL,RATE_LIMITER:{limit:async()=>({success:true})}});
const body=await res.json();assert.equal(res.status,200,'Provider call failed; verify billing, model access and runtime configuration.');
assert.equal(typeof body.answer,'string');assert.ok(body.answer.includes(t.id),'Model omitted transaction ID');assert.ok(body.answer.includes(t.date),'Model omitted exact date');assert.ok(body.answer.replace(/,/g,'').includes(String(t.amount)),'Model omitted amount');
console.log('Private live provider smoke test passed for '+t.id+'. No deployment performed.');
