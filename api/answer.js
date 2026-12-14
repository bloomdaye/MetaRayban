const attempts = new Map();
module.exports = async function(req,res) {
  if(req.method !== 'POST') return res.status(405).json({error:'Method not allowed'});
  const origin=req.headers.origin;
  if(origin && origin !== `https://${req.headers.host}`) return res.status(403).json({error:'Forbidden'});
  if(!process.env.APP_ACCESS_CODE || req.headers['x-app-code'] !== process.env.APP_ACCESS_CODE) return res.status(401).json({error:'Access code required'});
  const q=req.body?.question;
  if(typeof q !== 'string' || !q.trim() || q.length>2000) return res.status(400).json({error:'Invalid question'});
  const ip=String(req.headers['x-forwarded-for']||'unknown').split(',')[0];
  const now=Date.now(); for(const [k,v] of attempts) if(now-v.start>60000) attempts.delete(k);
  const v=attempts.get(ip)||{start:now,count:0}; if(++v.count>8) return res.status(429).json({error:'Too many requests'}); attempts.set(ip,v);
  try {
    const r=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:`Bearer ${process.env.OPENAI_API_KEY}`,'Content-Type':'application/json'},body:JSON.stringify({model:'gpt-4.1-mini',instructions:'한국어 AI 면접 연습 코치입니다. 질문에 자연스럽고 간결하게 2~3문장으로 답하세요. 실제 면접 대리 수행이 아닌 연습을 지원하세요.',input:q,max_output_tokens:300,store:false})});
    if(!r.ok) return res.status(502).json({error:'AI request failed'});
    const d=await r.json(); const answer=(d.output||[]).flatMap(o=>o.content||[]).filter(c=>c.type==='output_text').map(c=>c.text).join(' ');
    return res.status(200).json({answer:answer||'다시 말씀해 주세요.'});
  } catch { return res.status(502).json({error:'AI request failed'}); }
};
