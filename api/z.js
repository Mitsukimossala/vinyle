// Proxy lecture seule vers l'API publique de Zeffyr Music (pour la version gratuite du vinyle)
const OK=/^(recherche2\?q=[^&]{1,120}|fullsearch2\/[^?&]{1,120}|json\/(playlist|artist)\/\d{1,9}|json\/explore)$/;
async function yt(q){const r=await fetch("https://www.youtube.com/results?hl=fr&gl=FR&search_query="+encodeURIComponent(q),{headers:{"User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36","Accept-Language":"fr-FR,fr;q=0.9","Cookie":"CONSENT=YES+1; SOCS=CAI"}});
 const h=await r.text();const m=h.match(/var ytInitialData = (\{.*?\});<\/script>/s);if(!m)return {err:"noData",len:h.length};
 const d=JSON.parse(m[1]);const out=[];
 (function walk(o){if(!o||typeof o!=="object"||out.length>=20)return;if(o.videoRenderer){const v=o.videoRenderer;const t=(v.title&&v.title.runs||[]).map(x=>x.text).join("");const a=(v.ownerText&&v.ownerText.runs||[]).map(x=>x.text).join("");const L=v.lengthText&&v.lengthText.simpleText||"";
   const s=L.split(":").reduce((x,y)=>x*60+(+y),0);if(v.videoId&&L)out.push({key:v.videoId,titre:t,artiste:a,duree:String(s)});return}
   for(const k in o)walk(o[k])})(d);return {tab_video:out}}
module.exports=async(req,res)=>{
  const p=String((req.query&&req.query.p)||"");
  if(p.startsWith("yt?q=")){const q=decodeURIComponent(p.slice(5)).slice(0,120);try{const d=await yt(q);res.setHeader("Cache-Control","s-maxage=900");res.status(d.tab_video?200:502).json(d)}catch(e){res.status(502).json({error:"yt"})}return}
  if(!OK.test(p)){res.status(400).json({error:"bad path"});return}
  try{
    const r=await fetch("https://www.zeffyrmusic.com/api/"+p,{headers:{"User-Agent":"Mozilla/5.0 (vinyle-mitsuki)","Accept":"application/json"}});
    const t=await r.text();
    res.setHeader("Content-Type","application/json; charset=utf-8");
    res.setHeader("Cache-Control",/^json\//.test(p)?"s-maxage=3600, stale-while-revalidate=86400":"s-maxage=600");
    res.status(r.ok?200:502).send(t);
  }catch(e){res.status(502).json({error:"upstream"})}
};
