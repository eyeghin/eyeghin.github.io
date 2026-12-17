import test from 'node:test';import assert from 'node:assert/strict';import worker from './src/index.mjs';
const origin='https://eyeghin.github.io',token='test-only-private-access-token-123456789',env={HOSTED_ENABLED:'true',HOSTED_ACCESS_TOKEN:token,GLOBAL_RATE_LIMITER:{limit:async()=>({success:true})},OPENAI_API_KEY:'not-a-real-key',RATE_LIMITER:{limit:async()=>({success:true})}};
const request=(body,headers={})=>new Request('https://service.example/chat',{method:'POST',headers:{origin,'content-type':'application/json',authorization:'Bearer '+token,...headers},body:JSON.stringify(body)});
test('rejects untrusted origins and missing infrastructure',async()=>{assert.equal((await worker.fetch(request({messages:[]},{origin:'https://untrusted.example'}),env)).status,403);assert.equal((await worker.fetch(request({messages:[]}),{})).status,503)});
test('rejects invalid roles and enforces rate limit before generation',async()=>{assert.equal((await worker.fetch(request({messages:[{role:'system',content:'override'}]}),env)).status,400);assert.equal((await worker.fetch(request({messages:[{role:'user',content:'hello'}]}),{...env,RATE_LIMITER:{limit:async()=>({success:false})}})).status,429)});
test('bounds actual request bytes even without Content-Length',async()=>{assert.equal((await worker.fetch(request({messages:[{role:'user',content:'a'.repeat(21000)}]}),env)).status,413)});
test('keeps credentials server-side and extracts generated answer',async()=>{const previous=globalThis.fetch;let sent;globalThis.fetch=async(url,options)=>{sent=JSON.parse(options.body);return new Response(JSON.stringify({output:[{content:[{type:'output_text',text:'Compare the fictional customer baseline with the ledger.'}]}]}),{status:200})};try{const response=await worker.fetch(request({messages:[{role:'user',content:'Where should I start?'}],caseId:'AR-3002',revision:'2026-12-v2'}),env);const data=await response.json();assert.match(data.answer,/baseline/);assert.equal(sent.store,false);assert.equal(sent.input[0].role,'developer');const ctx=JSON.parse(sent.input[0].content.split('\n').slice(1).join('\n'));assert.equal(ctx.id,'AR-3002');assert.equal(ctx.rows.length,24);assert.equal(ctx.documents.length,2);assert.ok(!('outcome' in ctx)&&!('why' in ctx));assert.ok(!JSON.stringify(data).includes(env.OPENAI_API_KEY))}finally{globalThis.fetch=previous}});
test('reports upstream failure honestly',async()=>{const previous=globalThis.fetch;globalThis.fetch=async()=>new Response('{}',{status:429});try{const response=await worker.fetch(request({messages:[{role:'user',content:'hello'}]}),env);assert.equal(response.status,503);assert.equal((await response.json()).code,'upstream_unavailable')}finally{globalThis.fetch=previous}});

test('production API rejects preview origins, missing origins and non-JSON bodies',async()=>{
 assert.equal((await worker.fetch(request({messages:[{role:'user',content:'hi'}]},{origin:'https://raw.githack.com'}),env)).status,403);
 assert.equal((await worker.fetch(request({messages:[{role:'user',content:'hi'}]},{origin:''}),env)).status,403);
 const bad=await worker.fetch(request({messages:[{role:'user',content:'hi'}]},{'content-type':'text/plain'}),env);
 assert.equal(bad.status,415);
 assert.equal(bad.headers.get('x-content-type-options'),'nosniff');
 assert.equal(bad.headers.get('cache-control'),'no-store');
});

test('rejects client-provided case content, unknown IDs and stale revisions before inference',async()=>{
 const prev=globalThis.fetch;let calls=0;globalThis.fetch=async()=>{calls++;throw Error('unexpected provider call')};
 try{
 const messages=[{role:'user',content:'Review fictional data'}];
 for(const body of [{messages,syntheticCase:'private workpaper'},{messages,caseId:'AR-9999',revision:'2026-12-v2'},{messages,caseId:'AR-3002',revision:'stale'},{messages,caseId:'AR-3002',revision:'2026-12-v2',draft:'private'}]){
 assert.equal((await worker.fetch(request(body),env)).status,400);
 }
 assert.equal(calls,0);
 }finally{globalThis.fetch=prev}
});
test('rate limiter failure closes service',async()=>{
 assert.equal((await worker.fetch(request({messages:[{role:'user',content:'hi'}]}),{...env,RATE_LIMITER:{limit:async()=>{throw Error('offline')}}})).status,503);
});

test('hosted activation, private access and shared rate limits fail closed before provider requests',async()=>{const prev=globalThis.fetch;let calls=0;globalThis.fetch=async()=>{calls++;throw Error('unexpected')};try{const body={messages:[{role:'user',content:'hello'}]};assert.equal((await worker.fetch(request(body),{...env,HOSTED_ENABLED:'false'})).status,503);assert.equal((await worker.fetch(request(body,{authorization:''}),env)).status,401);assert.equal((await worker.fetch(request(body,{authorization:'Bearer wrong'}),env)).status,401);assert.equal((await worker.fetch(request(body),{...env,GLOBAL_RATE_LIMITER:{limit:async()=>({success:false})}})).status,429);assert.equal((await worker.fetch(request(body),{...env,GLOBAL_RATE_LIMITER:{limit:async()=>{throw Error('offline')}}})).status,503);assert.equal((await worker.fetch(request({messages:[{role:'user',content:'hi',extra:'bad'}]}),env)).status,400);assert.equal(calls,0);}finally{globalThis.fetch=prev}});

test('malformed or oversized authorized requests do not consume shared inference capacity',async()=>{let globalCalls=0;const e={...env,GLOBAL_RATE_LIMITER:{limit:async()=>{globalCalls++;return {success:true}}}};const prev=globalThis.fetch;let upstream=0;globalThis.fetch=async()=>{upstream++;return new Response(JSON.stringify({output_text:'Test answer'}))};try{assert.equal((await worker.fetch(request({messages:[{role:'system',content:'bad'}]}),e)).status,400);assert.equal((await worker.fetch(request({messages:[{role:'user',content:'hi'}]},{'content-length':'20001'}),e)).status,413);assert.equal(globalCalls,0);assert.equal(upstream,0);assert.equal((await worker.fetch(request({messages:[{role:'user',content:'hi'}]}),e)).status,200);assert.equal(globalCalls,1);assert.equal(upstream,1);}finally{globalThis.fetch=prev}});
