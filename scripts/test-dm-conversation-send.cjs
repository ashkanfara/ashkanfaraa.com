// Actual website callers, no outbound network. The fake RPC models transaction
// serialization; it is not a substitute for PostgreSQL execution/concurrency QA.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const crypto = require('node:crypto')
let ts
try { ts = require('typescript') }
catch { ts = require(path.resolve(__dirname, '../../../../site-redesign/node_modules/typescript')) }
const ROOT = path.resolve(__dirname, '..')
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8')
const environment = { SUPABASE_URL: 'https://database.invalid', SUPABASE_SERVICE_ROLE_KEY: 'fixture', INSTAGRAM_ACCESS_TOKEN: 'fixture', DM_WORKER_CALLBACK_SECRET: 'fixture' }
let fetchFake, policy, sends, rows, rpcBodies, safeLogs = 0
let feedback
const quiet = { log(){ safeLogs++ }, warn(){ safeLogs++ }, error(){ safeLogs++ } }
function load(p, imports = {}) {
  const module = { exports: {} }
  const code = ts.transpileModule(read(p), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText
  vm.runInNewContext(code, { module, exports: module.exports, require(name) {
    if (Object.hasOwn(imports, name)) return imports[name]
    if (name === 'crypto' || name === 'node:crypto') return crypto
    throw new Error(`Unexpected fixture import: ${name}`)
  }, process: { env: environment }, Buffer, Date, URL, AbortSignal, console: quiet,
  fetch: (...args) => fetchFake(...args), setTimeout, clearTimeout }, { filename: p })
  return module.exports
}
const response = (body, status = 200) => new Response(JSON.stringify(body), { status })
const db = load('src/lib/supabase.ts', { './dm-send-error': { isMetaWindowError: () => false } })
const uuid = n => `aaaaaaaa-aaaa-4aaa-8aaa-${String(n).padStart(12, '0')}`
const make = (n, state = 'PENDING_REVIEW', extra = {}) => ({ id: uuid(n), sender_id: '2222222222222222',
  created_at: `2026-12-17T00:00:${String(n).padStart(2,'0')}.000Z`, failed_reason: state,
  response_sent: false, processed: true, processing: false, generation_id: uuid(n + 100),
  response_text: 'fixture reply', message_text: `fixture inbound ${n}`, draft_source: 'CLAUDE_ROUTINE_v1', admin_regen: false, ...extra })
const newer = (a,b) => a.created_at > b.created_at || (a.created_at === b.created_at && a.id > b.id)
let locks
async function rpc(body) {
  rpcBodies.push(body)
  const initial = rows.get(body.p_buffer_id)
  if (!initial) return response(null)
  const prior = locks.get(initial.sender_id) || Promise.resolve()
  let release; const current = new Promise(r => { release = r })
  locks.set(initial.sender_id, current)
  await prior
  try {
    await new Promise(r => setImmediate(r)) // competing actual callers reach this boundary
    const r = rows.get(body.p_buffer_id), all = [...rows.values()]
    const keyword=body.p_send_mode==='keyword'
    if (body.p_ig_account_id !== 'default' || !['manual','auto','keyword'].includes(body.p_send_mode) ||
      !body.p_final_text?.trim() || body.p_final_text.length > (body.p_send_mode === 'auto' ? 400 : 1000) ||
      r.response_sent !== false || (keyword ? (r.failed_reason!=='SENDING' || r.generation_id!==null || body.p_expected_generation_id!==null ||
      r.draft_source!=='KEYWORD_FASTPATH_v1' || r.response_text!==body.p_final_text || r.final_response_text!==body.p_final_text || !r.sending_started_at)
      : !['PENDING_REVIEW','AI_RECOMMENDED_IGNORE'].includes(r.failed_reason)) ||
      r.generation_id !== body.p_expected_generation_id ||
      all.some(x => x.sender_id === r.sender_id && x.id !== r.id && (x.created_at==null || (keyword ? x.created_at>r.created_at : newer(x,r)))) ||
      all.some(x => x.sender_id === r.sender_id && x.id !== r.id && ['SENDING','SEND_STATUS_UNKNOWN'].includes(x.failed_reason)) ||
      (['auto','keyword'].includes(body.p_send_mode) && policy.human) ||
      policy.blocked || (body.p_send_mode === 'auto' && (policy.human || !policy.enrolled || r.admin_regen ||
      r.failed_reason !== 'PENDING_REVIEW' || r.draft_source !== 'CLAUDE_ROUTINE_v1' || r.response_text !== body.p_final_text))) return response(null)
    if(!keyword){r.failed_reason = 'SENDING'; r.final_response_text = body.p_final_text; r.sending_started_at = '2026-12-17T01:00:00.000Z'}
    return response({ sender_id:r.sender_id, created_at:r.created_at, response_text:r.response_text,
      message_text:r.message_text, draft_source:r.draft_source, sending_started_at:r.sending_started_at, generation_id:r.generation_id })
  } finally { release() }
}
async function finalize(body) {
  const initial=rows.get(body.p_buffer_id)
  if (!initial) return response(false)
  const prior=locks.get(initial.sender_id) || Promise.resolve()
  let release; const current=new Promise(r=>{release=r});locks.set(initial.sender_id,current);await prior
  try {
    const r=rows.get(body.p_buffer_id)
    if (body.p_ig_account_id !== 'default' || !body.p_message_id?.trim() || !body.p_final_text?.trim() ||
      r.generation_id !== body.p_expected_generation_id || r.sending_started_at !== body.p_sending_started_at ||
      r.final_response_text !== body.p_final_text) return response(false)
    if(r.failed_reason==='SENT' && r.response_sent && r.ig_message_id===body.p_message_id)return response(true)
    if(r.failed_reason!=='SENDING' || r.response_sent!==false)return response(false)
    r.failed_reason='SENT';r.response_sent=true;r.ig_message_id=body.p_message_id
    for(const x of rows.values()) if(x.sender_id===r.sender_id && x.id!==r.id &&
      (r.draft_context_ids || [r.id]).includes(x.id) && newer(r,x) && x.response_sent===false &&
      (['PENDING_REVIEW','DRAFT_FAILED','DRAFT_GENERATING','AI_RECOMMENDED_IGNORE'].includes(x.failed_reason) || (x.failed_reason===null && x.processed===false))) {
      x.failed_reason='SUPERSEDED';x.processed=true;x.processing=false
    }
    return response(true)
  } finally {release()}
}
function reset(seed) {
  rows = new Map(seed.map(r => [r.id, structuredClone(r)])); sends = 0; rpcBodies = []; locks = new Map(); feedback = []
  policy = { blocked: false, human: false, enrolled: true, readFailure: false, outcome: 'sent' }
  fetchFake = async (url, options = {}) => {
    const u = new URL(url)
    assert.equal(u.origin, 'https://database.invalid', 'No outbound provider/network destination is permitted')
    if (u.pathname === '/rest/v1/rpc/claim_dm_conversation_send') return rpc(JSON.parse(options.body))
    if (u.pathname === '/rest/v1/rpc/finalize_dm_conversation_send') return finalize(JSON.parse(options.body))
    if (u.pathname === '/rest/v1/dm_blocklist') return response(policy.blocked ? [{sender_id:'fixture'}] : [], policy.readFailure ? 503 : 200)
    if (u.pathname === '/rest/v1/conversation_state') return response(policy.badOwnership ? {} : policy.human ? [{conversation_owner:'human_temp'}] : [], policy.ownershipFailure ? 503 : 200)
    assert.equal(u.pathname, '/rest/v1/instagram_dm_buffer')
    if (u.searchParams.get('processed') === 'eq.false') return response([])
    if (u.searchParams.get('response_sent') === 'eq.true') return response([])
    const id = u.searchParams.get('id')?.replace(/^eq\./,''), r = rows.get(id)
    if (options.method === 'PATCH') {
      if (!r || r.failed_reason !== 'DRAFT_GENERATING' || r.generation_id !== u.searchParams.get('generation_id')?.replace(/^eq\./,'')) return response([])
      Object.assign(r, JSON.parse(options.body)); return response([{id}])
    }
    return response(r ? [r] : [])
  }
}
const mocks = { ...db, getBlockedSenderIds: async () => new Set(policy.blocked ? ['2222222222222222'] : []),
  archiveWindowClosedSiblingsForSender: async () => 0, getAutoModeRecord: async () => null,
  upsertAutoModeEnrollment: async () => {}, isAutoModeActive: async () => policy.enrolled,
  saveDmFeedback: async value => { feedback.push(value) }, supersedeBundleSiblings: async () => 0 }
const next = { NextResponse: { json(body, options) { return { body, status: options?.status || 200 } } } }
const engine = { async sendViaEngine({dmId, finalText, generationId, sendingStartedAt}) { sends++; const r=rows.get(dmId)
  if (policy.outcome === 'sent') assert.equal(await db.markDmSent(dmId,finalText,'fixture-provider-id',generationId,sendingStartedAt),true)
  else r.failed_reason='SEND_STATUS_UNKNOWN'
  return {outcome:policy.outcome,igMessageId:policy.outcome === 'sent' ? 'fixture-provider-id' : null} } }
const shared = { 'next/server':next,'@/lib/supabase':mocks,'@/lib/dm-send-engine':engine,
  '@/lib/dm-routine-contract':load('src/lib/dm-routine-contract.ts'),
  '@/lib/dm-conversation-context': { writeConversationMemoryDurable: async () => {} },
  '@/lib/adminSession': { requireAdminSession:()=>true,validateSameOrigin:()=>true } }
const callback = load('src/app/api/dm-draft-callback/route.ts', shared)
const manual = load('src/app/api/admin/dm-inbox/send/route.ts', shared)
const request = body => new Request('https://app.invalid/fixture', { method:'POST',headers:{Authorization:'Bearer fixture'},body:JSON.stringify(body) })
const cb = (r,coverage) => callback.POST(request({buffer_id:r.id,sender_id:r.sender_id,generation_id:r.generation_id,
  draft_text:r.response_text,prompt_version:'2026-09-03-v1',draft_source:'CLAUDE_ROUTINE_v1',auto_approved:true,
  ...(coverage===undefined?{}:{covered_buffer_ids:coverage})}))
const send = r => manual.POST(request({id:r.id,finalText:r.response_text}))
let assertions = 0
async function test(name, fn) { await fn(); assertions++; }
;(async()=>{
 await test('same-row concurrent approvals send once',async()=>{const r=make(1);reset([r]);await Promise.all([send(r),send(r)]);assert.equal(sends,1)})
 await test('competing automatic sibling generations select only newest covered turn',async()=>{const a=make(1,'DRAFT_GENERATING'),b=make(2,'DRAFT_GENERATING');reset([a,b]);await Promise.all([cb(a),cb(b,[a.id,b.id])]);assert.equal(sends,1);assert.equal(rows.get(a.id).failed_reason,'SUPERSEDED');assert.equal(rows.get(a.id).message_text,a.message_text);assert.equal(rows.get(a.id).generation_id,a.generation_id);assert.equal(rows.size,2);assert.equal(rows.get(b.id).failed_reason,'SENT');assert.equal(feedback.length,1);assert.equal(feedback[0].bufferId,b.id);assert.equal(feedback[0].sendState,'SENT');assert.equal(feedback[0].finalSentResponse,b.response_text)})
 await test('concurrent duplicate callbacks send and record feedback once',async()=>{const r=make(1,'DRAFT_GENERATING');reset([r]);await Promise.all([cb(r),cb(r)]);assert.equal(sends,1);assert.equal(feedback.length,1)})
 await test('manual and auto competing for same row send once',async()=>{const r=make(2,'DRAFT_GENERATING');reset([r]);await Promise.all([cb(r),send(r)]);assert.equal(sends,1)})
 await test('newer saved draft blocks old manual approval',async()=>{const a=make(1),b=make(2);reset([a,b]);assert.equal((await send(a)).status,409);assert.equal(sends,0)})
 await test('same timestamp deterministically prefers greater id',async()=>{const a=make(1),b=make(2,'PENDING_REVIEW',{created_at:a.created_at});reset([a,b]);await Promise.all([send(a),send(b)]);assert.equal(sends,1);assert.equal(rows.get(b.id).failed_reason,'SENT')})
 await test('changed generation cannot claim replacement draft',async()=>{const r=make(1);reset([r]);rows.get(r.id).generation_id=uuid(999);assert.equal(await db.claimDmForSend(r.id,r.response_text,r.generation_id,'auto'),null);assert.equal(sends,0)})
 for(const state of ['SENDING','SEND_STATUS_UNKNOWN']) await test(`${state} sibling holds conversation`,async()=>{const a=make(1,state),b=make(2);reset([a,b]);assert.equal((await send(b)).status,409);assert.equal(sends,0)})
 await test('long automatic draft remains whole in review',async()=>{const r=make(1,'DRAFT_GENERATING',{response_text:'x'.repeat(401)});reset([r]);const out=await cb(r);assert.equal(out.body.reason,'auto_reply_too_long');assert.equal(rows.get(r.id).response_text,r.response_text);assert.equal(rows.get(r.id).failed_reason,'PENDING_REVIEW');assert.equal(sends,0);assert.equal(rpcBodies.length,0)})
 await test('UTF16 automatic boundary counts supplementary characters twice',async()=>{const r=make(1,'DRAFT_GENERATING',{response_text:'x'.repeat(399)+'\u{1f642}'});reset([r]);await cb(r);assert.equal(sends,0);assert.equal(rows.get(r.id).response_text.length,401)})
 await test('exactly400 automatic units remain eligible',async()=>{const r=make(1,'DRAFT_GENERATING',{response_text:'x'.repeat(400)});reset([r]);await cb(r);assert.equal(sends,1)})
 await test('full human-approved1000 character reply stays available',async()=>{const r=make(1,'PENDING_REVIEW',{response_text:'x'.repeat(1000)});reset([r]);await send(r);assert.equal(sends,1)})
 await test('legitimate newer followup after confirmed send is eligible',async()=>{const a=make(1,'SENT',{response_sent:true}),b=make(2);reset([a,b]);await send(b);assert.equal(sends,1)})
 await test('blocklist read failure prevents draft acceptance and send',async()=>{const r=make(1,'DRAFT_GENERATING');reset([r]);policy.readFailure=true;assert.equal((await cb(r)).status,503);assert.equal(rows.get(r.id).failed_reason,'DRAFT_GENERATING');assert.equal(sends,0)})
 for(const key of ['ownershipFailure','badOwnership']) await test(`${key} fails closed`,async()=>{const r=make(1,'DRAFT_GENERATING');reset([r]);policy[key]=true;assert.equal((await cb(r)).status,503);assert.equal(rows.get(r.id).failed_reason,'DRAFT_GENERATING');assert.equal(sends,0)})
 await test('human takeover retains automatic stop',async()=>{const r=make(1,'DRAFT_GENERATING');reset([r]);policy.human=true;assert.equal((await cb(r)).status,409);assert.equal(sends,0)})
 await test('manual reply during human takeover remains allowed',async()=>{const r=make(1);reset([r]);policy.human=true;await send(r);assert.equal(sends,1)})
 await test('regeneration always stays review only',async()=>{const r=make(1,'DRAFT_GENERATING',{admin_regen:true});reset([r]);await cb(r);assert.equal(sends,0);assert.equal(rows.get(r.id).failed_reason,'PENDING_REVIEW')})
 await test('ambiguous provider outcome cannot be retried by sibling or retire covered input',async()=>{const older=make(1),a=make(2,'PENDING_REVIEW',{draft_context_ids:[uuid(1),uuid(2)]});reset([older,a]);policy.outcome='unknown';await send(a);rows.set(uuid(3),make(3));await send(make(3));assert.equal(sends,1);assert.equal(rows.get(a.id).failed_reason,'SEND_STATUS_UNKNOWN');assert.equal(rows.get(older.id).failed_reason,'PENDING_REVIEW')})
 await test('automatic unknown outcome is truthfully reported and leaves siblings unanswered',async()=>{const a=make(1),b=make(2,'DRAFT_GENERATING');reset([a,b]);policy.outcome='unknown';const out=await cb(b,[a.id,b.id]);assert.equal(out.body.auto_sent,false);assert.equal(out.body.send_outcome,'unknown');assert.equal(rows.get(a.id).failed_reason,'PENDING_REVIEW');assert.equal(feedback.length,0)})
 await test('claim reserves primary without retiring unanswered siblings',async()=>{const a=make(1),b=make(2,'PENDING_REVIEW',{draft_context_ids:[uuid(1),uuid(2)]});reset([a,b]);const c=await db.claimDmForSend(b.id,b.response_text,b.generation_id,'manual');assert.ok(c);assert.equal(c.generationId,b.generation_id);assert.equal(rows.get(a.id).failed_reason,'PENDING_REVIEW');assert.equal(rows.get(b.id).failed_reason,'SENDING')})
 await test('finalization fences generation, token, exact text and provider MID',async()=>{const a=make(1),b=make(2,'PENDING_REVIEW',{draft_context_ids:[uuid(1),uuid(2)]});reset([a,b]);const c=await db.claimDmForSend(b.id,b.response_text,b.generation_id,'manual');for(const [text,mid,gen,stamp] of [[b.response_text,'fixture-mid',uuid(999),c.sendingStartedAt],[b.response_text,'fixture-mid',c.generationId,'2026-12-17T02:00:00.000Z'],['different','fixture-mid',c.generationId,c.sendingStartedAt],[b.response_text,'',c.generationId,c.sendingStartedAt]])assert.equal(await db.markDmSent(b.id,text,mid,gen,stamp),false);assert.equal(rows.get(a.id).failed_reason,'PENDING_REVIEW');assert.equal(rows.get(b.id).failed_reason,'SENDING');assert.equal(await db.markDmSent(b.id,b.response_text,'fixture-mid',c.generationId,c.sendingStartedAt),true);assert.equal(rows.get(a.id).failed_reason,'SUPERSEDED');assert.equal(await db.markDmSent(b.id,b.response_text,'fixture-mid',c.generationId,c.sendingStartedAt),true);assert.equal(await db.markDmSent(b.id,b.response_text,'different-mid',c.generationId,c.sendingStartedAt),false)})
 await test('uncovered late same-time lower-id arrival survives confirmed finalization',async()=>{const a=make(1),b=make(3,'PENDING_REVIEW',{draft_context_ids:[uuid(1),uuid(3)]});reset([a,b]);const c=await db.claimDmForSend(b.id,b.response_text,b.generation_id,'manual');const late=make(2,'PENDING_REVIEW',{created_at:b.created_at});rows.set(late.id,late);assert.equal(await db.markDmSent(b.id,b.response_text,'fixture-mid',c.generationId,c.sendingStartedAt),true);assert.equal(rows.get(a.id).failed_reason,'SUPERSEDED');assert.equal(rows.get(late.id).failed_reason,'PENDING_REVIEW')})
 await test('coverage cannot retire another sender or legacy uncovered input',async()=>{const foreign=make(1,'PENDING_REVIEW',{sender_id:'3333333333333333'}),old=make(2),b=make(3,'PENDING_REVIEW',{draft_context_ids:[uuid(1),uuid(3)]});reset([foreign,old,b]);await send(b);assert.equal(rows.get(foreign.id).failed_reason,'PENDING_REVIEW');assert.equal(rows.get(old.id).failed_reason,'PENDING_REVIEW');assert.equal(rows.get(b.id).failed_reason,'SENT')})
 for(const coverage of [[],[uuid(1),uuid(1)],['invalid'],[uuid(2)]]) await test('invalid trusted coverage rejected before write',async()=>{const r=make(1,'DRAFT_GENERATING');reset([r]);assert.equal((await cb(r,coverage)).status,422);assert.equal(rows.get(r.id).failed_reason,'DRAFT_GENERATING');assert.equal(sends,0)})
 await test('lost finalization response cannot overwrite committed SENT with UNKNOWN',async()=>{const r=make(1,'SENT',{response_sent:true});reset([r]);const original=fetchFake;let checked=false;fetchFake=async(url,options)=>{const u=new URL(url);if(options?.method==='PATCH' && JSON.parse(options.body).failed_reason==='SEND_STATUS_UNKNOWN'){assert.equal(u.searchParams.get('failed_reason'),'eq.SENDING');assert.equal(u.searchParams.get('response_sent'),'eq.false');checked=true}return original(url,options)};await db.markDmStatusUnknown(r.id);assert.equal(checked,true);assert.equal(rows.get(r.id).failed_reason,'SENT')})
 await test('wire uses dedicated RPC, expected generation and fixed legacy account',async()=>{const r=make(1);reset([r]);await db.claimDmForSend(r.id,r.response_text,r.generation_id,'auto');assert.equal(rpcBodies.length,1);assert.deepEqual(rpcBodies[0],{p_buffer_id:r.id,p_final_text:r.response_text,p_expected_generation_id:r.generation_id,p_ig_account_id:'default',p_send_mode:'auto'})})
 await test('null-generation human reservation finalizes with null generation',async()=>{const r=make(1,'PENDING_REVIEW',{generation_id:null});reset([r]);const c=await db.claimDmForSend(r.id,r.response_text,null,'manual');assert.ok(c);assert.equal(c.generationId,null);assert.equal(await db.markDmSent(r.id,r.response_text,'fixture-null-mid',null,c.sendingStartedAt),true)})
 const keywordRow=(n,extra={})=>make(n,'SENDING',{generation_id:null,draft_source:'KEYWORD_FASTPATH_v1',final_response_text:'fixture reply',sending_started_at:'2026-12-17T00:59:00.123Z',...extra})
 await test('keyword shares claim boundary and preserves original token',async()=>{const r=keywordRow(1);reset([r]);policy.enrolled=false;const c=await db.claimDmForSend(r.id,r.response_text,null,'keyword');assert.ok(c);assert.equal(c.sendingStartedAt,r.sending_started_at);assert.equal(c.generationId,null);assert.equal(rows.get(r.id).sending_started_at,r.sending_started_at);assert.equal(await db.markDmSent(r.id,r.response_text,'fixture-keyword-mid',null,c.sendingStartedAt),true)})
 await test('invalid keyword reservation facts reject without token rotation',async()=>{for(const extra of [{generation_id:uuid(99)},{draft_source:'CLAUDE_ROUTINE_v1'},{response_text:'different'},{final_response_text:'different'},{sending_started_at:null}]){const r=keywordRow(1,extra);reset([r]);assert.equal(await db.claimDmForSend(r.id,'fixture reply',null,'keyword'),null);assert.equal(rows.get(r.id).sending_started_at,r.sending_started_at)}})
 await test('keyword same-time sibling ID does not add new strict tie rule',async()=>{const r=keywordRow(1),s=make(2,'PENDING_REVIEW',{created_at:r.created_at});reset([r,s]);assert.ok(await db.claimDmForSend(r.id,r.response_text,null,'keyword'))})
 await test('keyword newer row, unknown and human takeover remain held',async()=>{for(const mode of ['newer','unknown','human']){const r=keywordRow(2),s=make(mode==='newer'?3:1,mode==='unknown'?'SEND_STATUS_UNKNOWN':'PENDING_REVIEW');reset([r,s]);policy.human=mode==='human';assert.equal(await db.claimDmForSend(r.id,r.response_text,null,'keyword'),null)}})
 await test('existing keyword SENDING prevents simultaneous AI claim',async()=>{const ai=make(1),kw=keywordRow(2);reset([ai,kw]);const result=await Promise.all([db.claimDmForSend(ai.id,ai.response_text,ai.generation_id,'auto'),db.claimDmForSend(kw.id,kw.response_text,null,'keyword')]);assert.equal(result.filter(Boolean).length,1);assert.equal(result[0],null);assert.ok(result[1])})
 await test('AI reservation wins before keyword insertion and keyword rejects',async()=>{const ai=make(1),kw=keywordRow(2);reset([ai]);assert.ok(await db.claimDmForSend(ai.id,ai.response_text,ai.generation_id,'auto'));rows.set(kw.id,kw);assert.equal(await db.claimDmForSend(kw.id,kw.response_text,null,'keyword'),null);assert.equal(rows.get(ai.id).failed_reason,'SENDING')})
 await test('keyword caller retains final guards, shared claim then engine and confirmed cleanup',async()=>{const source=read('src/lib/dm-keyword-fastpath.ts');const claim=source.indexOf("const sendClaim = await claimDmForSend(id, text, null, 'keyword')"),send=source.indexOf('const result = await sendViaEngine'),success=source.indexOf("if (result.outcome === 'sent')"),retire=source.indexOf('await supersedeOlderDrafts(event, id)');assert.ok(claim>source.indexOf('if (finalAccess.denied || concurrent || newer.length)'));assert.ok(send>claim);assert.ok(retire>success && success>send);assert.ok(source.includes('sendingStartedAt: sendClaim.sendingStartedAt, generationId: sendClaim.generationId'));assert.ok(source.includes('KEYWORD_GUARD_SUPPRESSED'))})
 await test('RPC unavailable never falls back to per-row PATCH',async()=>{const r=make(1);reset([r]);let count=0;fetchFake=async(url,options)=>{count++;assert.equal(new URL(url).pathname,'/rest/v1/rpc/claim_dm_conversation_send');assert.equal(options.method,'POST');return response({},503)};await assert.rejects(()=>db.claimDmForSend(r.id,r.response_text,r.generation_id,'auto'),/claim failed/);assert.equal(count,1);assert.equal(sends,0)})
 await test('SQL has reservation/finalization, coverage, transaction and service-only boundaries',async()=>{const sql=read('DM_CONVERSATION_SEND_CLAIM.sql');for(const token of ['pg_advisory_xact_lock','FOR UPDATE','p_ig_account_id IS DISTINCT FROM \'default\'','v_row.generation_id::text IS DISTINCT FROM p_expected_generation_id','(b.created_at, b.id) > (v_row.created_at, v_row.id)',"('SENDING', 'SEND_STATUS_UNKNOWN')",'public.dm_blocklist','public.conversation_state','public.dm_auto_mode',"THEN 400 ELSE 1000",'FROM PUBLIC, anon, authenticated','TO service_role','ADD COLUMN draft_context_ids uuid[]','v_row.sending_started_at IS DISTINCT FROM p_sending_started_at','b.id = ANY(COALESCE(v_row.draft_context_ids, ARRAY[v_row.id]))','SECURITY INVOKER'])assert.ok(sql.includes(token),token);assert.equal(sql.includes('SECURITY DEFINER'),false);const claim=sql.split('CREATE FUNCTION public.finalize_dm_conversation_send')[0];assert.equal(claim.includes("SET failed_reason = 'SUPERSEDED'"),false)})
 const result={passed:assertions,failed:0,network:'absent; fetch accepts database.invalid fixture only',modelCalls:0,providerSends:0,scope:'actual TypeScript callers with serialized in-memory reservation/finalization RPCs; SQL execution and PostgreSQL concurrency not proven'}
 fs.writeFileSync(path.join(ROOT,'../send-boundary-offline-qa-report.json'),JSON.stringify(result,null,2)+'\n')
 console.log(JSON.stringify(result))
})().catch(e=>{console.error(e.stack);process.exitCode=1})
