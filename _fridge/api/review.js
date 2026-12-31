import { list, put, del } from '@vercel/blob';
import { body, fields, image, imageType, jsonFile, jsonType, manifest, gallery, read, reply, failure, uuid, Problem } from '../common.js';

// This entry point is deployed ONLY on the Vercel Authentication protected host.
// It must never respond on a production alias, including after a promotion.
async function route(req){
  const host=process.env.VERCEL_URL;
  if(process.env.VERCEL_ENV!=='preview'||!host||req.headers.get('host')!==host)
    throw new Problem(403,'Open the protected review link from Mother’s desk.');
  const url=new URL(req.url);
  if(req.method==='GET'){
    if(url.searchParams.has('image')){
      const id=url.searchParams.get('image');
      if(!uuid.test(id))throw new Problem(404,'Picture not found.');
      return image((url.searchParams.has('pinned')?'display/':'inbox/')+id+'.webp');
    }
    const [q,live]=await Promise.all([list({prefix:'queue/',limit:120}),gallery()]);
    const rows=[];
    for(let i=0;i<q.blobs.length;i+=8){
      const batch=await Promise.all(q.blobs.slice(i,i+8).map(b=>jsonFile(b.pathname)));
      for(const m of batch)if(m&&!live.value.some(p=>p.id===m.value.id))rows.push(m.value);
    }
    return reply({waiting:rows.sort((a,b)=>b.created-a.created),live:live.value});
  }
  if(req.method!=='POST'||req.headers.get('origin')!=='https://'+host||req.headers.get('x-fridge-review')!=='1')
    throw new Problem(403,'Use the review dashboard.');
  const d=await body(req,3500), {id,action}=d;
  if(typeof id!=='string'||!uuid.test(id)||!['approve','reject','unpin','award','withdraw'].includes(action))throw new Problem(400,'Invalid choice.');
  const info='queue/'+id+'.json', inbox='inbox/'+id+'.webp', displayed='display/'+id+'.webp';
  const live=await gallery(),found=live.value.some(p=>p.id===id);
  const stale=()=>new Problem(409,'The queue changed. Refresh the desk and try again.');
  let next;
  if(action==='award'||action==='withdraw'){
    const entry=live.value.find(p=>p.id===id);
    if(!entry)throw stale();
    if(action==='award'){
      if(!['gadgets','reskins'].includes(entry.key))throw new Problem(400,'Choose an approved gadget or reskin.');
      if(typeof d.month!=='string'||!/^20\d{2}-(0[1-9]|1[0-2])$/.test(d.month))throw new Problem(400,'Choose a month and year.');
      if(entry.award)throw new Problem(409,'This creation is already in the hall.');
      if(live.value.some(p=>p.award===d.month))throw new Problem(409,'That month already has a winner. Remove its award before changing the winner.');
      entry.award=d.month;
    }else{
      if(!entry.award||entry.award!==d.month)throw stale();
      delete entry.award;
    }
    next=live.value;
  }else if(action==='unpin'){
    if(!found)throw stale();
    if(live.value.find(p=>p.id===id).award)throw new Problem(409,'Remove the award before removing this picture.');
    next=live.value.filter(p=>p.id!==id);
  }else{
    const item=await jsonFile(info);
    if(!item||found)throw stale();
    if(action==='reject'){
      await del([info,inbox]);
      return reply({ok:true});
    }
    const clean=fields(d);
    const source=await read(inbox);
    if(!source)throw stale();
    await put(displayed,Buffer.from(await new Response(source.stream).arrayBuffer()),{...imageType,allowOverwrite:true});
    next=[{id,...clean,created:Date.now()},...live.value];
  }
  try{
    await put(manifest,JSON.stringify(next),{...jsonType,...(live.etag?{ifMatch:live.etag,allowOverwrite:true}:{})});
  }catch(err){
    if(err.name==='BlobPreconditionFailedError'||/already exists/i.test(err.message))throw stale();
    throw err;
  }
  if(action==='approve')await del([info,inbox]);
  if(action==='unpin')await del(displayed);
  return reply({ok:true});
}

export default {
  async fetch(req){
    try{return await route(req)}catch(e){return failure(e)}
  }
};
