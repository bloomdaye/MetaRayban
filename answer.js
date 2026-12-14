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
    if (!process.env.GEMINI_API_KEY) return res.status(503).json({error:'GEMINI_API_KEY missing'});
    const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',{method:'POST',headers:{'x-goog-api-key':process.env.GEMINI_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({systemInstruction:{parts:[{text:'한국어 AI 면접 연습 코치입니다. 질문에 간결하게 2~3문장으로 답하세요.'}]},contents:[{parts:[{text:q}]}],generationConfig:{maxOutputTokens:400,thinkingConfig:{thinkingBudget:0}}})});
    if(!r.ok){console.error('Gemini HTTP status',r.status);return res.status(502).json({error:'Gemini HTTP '+r.status});}
    const d=await r.json(); const answer=(d.candidates?.[0]?.content?.parts||[]).filter(p=>!p.thought).map(p=>p.text||'').join(' ');
    return res.status(200).json({answer:answer||'다시 말씀해 주세요.'});
  } catch { return res.status(502).json({error:'AI request failed'}); }
};
