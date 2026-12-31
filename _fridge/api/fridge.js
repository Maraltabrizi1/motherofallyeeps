import { list, put } from '@vercel/blob';
import { randomUUID, createHmac } from 'node:crypto';
import sharp from 'sharp';
import { base, gallery, image, imageType, jsonType, fields, body, reply, failure, Problem, uuid } from '../common.js';

async function send(req){
  if(req.headers.get('origin')!==base)throw new Problem(403,'Please use the secure fridge page.');
  const data=await body(req,2100000);
  if(data.permission!==true || data.website!=='')throw new Problem(400,'Please confirm you have permission to share.');
  const meta=fields(data);
  if(typeof data.picture!=='string'||!/^data:image\/(webp|jpeg|png);base64,/.test(data.picture))
    throw new Problem(400,'Choose a JPEG, PNG or WebP picture.');
  const bin=Buffer.from(data.picture.slice(data.picture.indexOf(',')+1),'base64');
  if(bin.length>1500000)throw new Problem(413,'Choose a smaller picture.');
  const hour=Math.floor(Date.now()/3600000);
  const ip=req.headers.get('x-vercel-forwarded-for')||req.headers.get('x-real-ip')||'other';
  const tag=createHmac('sha256',process.env.BLOB_READ_WRITE_TOKEN).update('fridge-rate/'+hour+'/'+ip).digest('hex');
  const prefix='rate/'+tag+'/';
  const [used,waiting]=await Promise.all([list({prefix,limit:3}),list({prefix:'queue/',limit:80})]);
  if(used.blobs.length>=3)throw new Problem(429,'That’s three pictures this hour. Please come back next hour.');
  if(waiting.blobs.length>=80)throw new Problem(429,'Mother’s desk is full. Please check back later.');
  let pic;
  try {
    const decoder=sharp(bin,{limitInputPixels:4000000,failOn:'error'});
    const info=await decoder.metadata();
    if(!['jpeg','png','webp'].includes(info.format)||(info.pages||1)>1||Math.min(info.width,info.height)<32)throw Error();
    pic=await decoder.rotate().resize(1500,1500,{fit:'inside',withoutEnlargement:true}).webp({quality:86}).toBuffer();
  }catch{throw new Problem(400,'Please choose a still JPEG, PNG or WebP picture.')}
  const id=randomUUID(),created=Date.now();
  try{
    await put(prefix+used.blobs.length,'1',{access:'private',ttlDays:1,addRandomSuffix:false});
  }catch(e){
    if(/exist|overwrite/i.test(e.message))throw new Problem(429,'Please wait a moment before sending another picture.');
    throw e;
  }
  await put('inbox/'+id+'.webp',pic,{...imageType,ttlDays:90});
  await put('queue/'+id+'.json',JSON.stringify({id,created,...meta}),{...jsonType,ttlDays:90});
  return reply({received:true},201);
}

async function route(req){
  if(req.method==='OPTIONS')return new Response(null,{status:204});
  if(req.method==='POST')return send(req);
  if(req.method!=='GET')throw new Problem(405,'Method not allowed.');
  const query=new URL(req.url).searchParams;
  if(query.has('image')){
    const id=query.get('image');
    if(!uuid.test(id)||!(await gallery()).value.some(p=>p.id===id))throw new Problem(404,'Picture not found.');
    return image('display/'+id+'.webp',true);
  }
  if(query.size)throw new Problem(404,'Not found.');
  const {value}=await gallery();
  const res=reply(value.map(({id,title,by,key,award})=>({id,title,by,key,...(award?{award}:{})})));
  res.headers.set('Cache-Control','public, max-age=0, s-maxage=15');
  return res;
}

export default {
  async fetch(req) {
    let result;
    try{result=await route(req)}catch(e){result=failure(e)}
    result.headers.set('Access-Control-Allow-Origin',base);
    result.headers.set('Access-Control-Allow-Methods','GET, POST, OPTIONS');
    result.headers.set('Access-Control-Allow-Headers','Content-Type');
    result.headers.set('Access-Control-Max-Age','600');
    return result;
  }
};
