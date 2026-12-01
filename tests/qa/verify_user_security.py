"""Run after lovable auth-session for a temporary normal QA user.
QA_ACTIVE_SESSION_ID names that user's server-created live session; QA_OTHER_USER_ID names a foreign fixture owner.
Does not print or store credentials. Expects the demo to have been exhausted by test setup.
"""
import asyncio, os
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context

async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True); c=await signed_in_context(b); page=await c.new_page()
  await page.goto('http://localhost:8080/billing'); await page.get_by_text('Demo remaining',exact=True).wait_for(timeout=30000)
  results=await page.evaluate('''async (input)=>{
    const {supabase:s}=await import('/src/integrations/supabase/client.ts');const {data:{user}}=await s.auth.getUser();const r={};
    const foreign=await s.rpc('current_billable_subscription',{p_user_id:input.otherUser,p_environment:'sandbox'});r.foreignSubscriptionDenied=!!foreign.error;
    const foreignRows=await s.from('subscriptions').select('user_id').eq('user_id',input.otherUser);r.foreignTableReadBlocked=!foreignRows.error && foreignRows.data.length===0;
    for(const field of ['usage_accounted_seconds','credits_used','access_type','payment_environment','status']){const values={usage_accounted_seconds:0,credits_used:0,access_type:'paid',payment_environment:'live',status:'active'};const x=await s.from('interview_sessions').update({[field]:values[field]}).eq('id',input.sessionId);r[field+'WriteDenied']=!!x.error;}
    const demo=await s.from('demo_usage').update({consumed_seconds:0}).eq('user_id',user.id);r.demoWriteDenied=!!demo.error;
    const {createSttSession}=await import('/src/lib/copilot.functions.ts');try{await createSttSession({data:{sessionId:input.sessionId}});r.expiredSttDenied=false}catch{r.expiredSttDenied=true}
    const {data:{session}}=await s.auth.getSession();
    for(const [path,body] of [['/api/live-answer',{sessionId:input.sessionId,questionText:'Tell me about your experience'}],['/api/answer-stream',{sessionId:input.sessionId,questionId:'00000000-0000-4000-8000-000000000000'}]]){const x=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token},body:JSON.stringify(body)});r[path+'ExpiredDenied']=x.status===403;}
    return r;
  }''',{'sessionId':os.environ['QA_ACTIVE_SESSION_ID'],'otherUser':os.environ['QA_OTHER_USER_ID']})
  for name,passed in results.items():
   assert passed, name
   print('PASS',name)
  await page.goto('http://localhost:8080/admin'); await page.get_by_text('Administrator access required',exact=True).first.wait_for(timeout=30000); print('PASS normal user admin denied')
  await b.close()
asyncio.run(main())
