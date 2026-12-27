// Anonymous visit counter only. No personal data, no export data.
const SUPABASE_URL='https://dbltbwubdttensvkslix.supabase.co';
const KEY='sb_publishable_Dqep_6bffgpMDu7ju0eCBw_fDs_yiJT';
module.exports=async(req,res)=>{
  try{
    const r=await fetch(SUPABASE_URL+'/rest/v1/rpc/wrapped_ping',{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+KEY,'Content-Type':'application/json'},body:'{}'});
    const data=await r.json().catch(()=>null);
    res.status(200).json({ok:r.ok,visits:data});
  }catch(e){res.status(200).json({ok:false});}
};
