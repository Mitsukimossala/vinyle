// Proxy lecture seule vers l'API publique de Zeffyr Music (pour la version gratuite du vinyle)
const OK=/^(recherche2\?q=[^&]{1,120}|fullsearch2\/[^?&]{1,120}|json\/(playlist|artist)\/\d{1,9}|json\/explore)$/;
module.exports=async(req,res)=>{
  const p=String((req.query&&req.query.p)||"");
  if(!OK.test(p)){res.status(400).json({error:"bad path"});return}
  try{
    const r=await fetch("https://www.zeffyrmusic.com/api/"+p,{headers:{"User-Agent":"Mozilla/5.0 (vinyle-mitsuki)","Accept":"application/json"}});
    const t=await r.text();
    res.setHeader("Content-Type","application/json; charset=utf-8");
    res.setHeader("Cache-Control",/^json\//.test(p)?"s-maxage=3600, stale-while-revalidate=86400":"s-maxage=600");
    res.status(r.ok?200:502).send(t);
  }catch(e){res.status(502).json({error:"upstream"})}
};
