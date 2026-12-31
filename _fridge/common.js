import { get, put } from '@vercel/blob';

export const base = 'https://motherofallyeeps.com';
export const manifest = 'display/gallery.json';
export const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
export const jsonType = {access:'private', contentType:'application/json', addRandomSuffix:false};
export const imageType = {access:'private', contentType:'image/webp', addRandomSuffix:false};

export function safeText(value, max, required=false) {
  const t = typeof value==='string' ? value.normalize('NFC').trim().replace(/\s+/g,' ') : '';
  if ((required&&!t) || t.length>max || /[\p{Cc}\p{Cf}<>@]|https?:|www\.|\d[\d\s().-]{6,}\d/iu.test(t))
    throw new Problem(400,'Use a short caption and a game nickname only. Leave out contact details and links.');
  return t;
}
export function fields(d) {
  if (!['art','reskins','gadgets','irl','family'].includes(d.key)) throw new Problem(400,'Choose a category.');
  return {key:d.key, title:safeText(d.title,64,true), by:safeText(d.by,24)};
}
export class Problem extends Error {
  constructor(code,message){super(message);this.code=code}
}
export async function read(path) {
  return get(path,{access:'private',useCache:false});
}
export async function jsonFile(path) {
  const f=await read(path);
  if(!f)return null;
  return {value:await new Response(f.stream).json(),etag:f.blob.etag};
}
export async function gallery() {
  const data=await jsonFile(manifest);
  return data||{value:[],etag:null};
}
export async function image(path,cache=false) {
  const item=await read(path);
  if(!item)throw new Problem(404,'Picture not found.');
  return new Response(item.stream,{headers:{
    'Content-Type':'image/webp','X-Content-Type-Options':'nosniff',
    'Cache-Control':cache?'public, max-age=60':'private, no-store',
    'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"
  }});
}
export function reply(data,status=200){
  return Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
export function failure(e) {
  if(e instanceof Problem)return reply({error:e.message},e.code);
  console.error('Fridge request failed',e.name,e.statusCode || '');
  return reply({error:'Something went wrong. Please try again shortly.'},503);
}
export async function body(req,max){
  if(req.headers.get('content-type')?.split(';')[0]!=='application/json')throw new Problem(415,'Use the submission form.');
  if(Number(req.headers.get('content-length'))>max)throw new Problem(413,'Picture too large.');
  const bytes=await req.arrayBuffer();
  if(bytes.byteLength>max)throw new Problem(413,'Picture too large.');
  try{const d=JSON.parse(new TextDecoder().decode(bytes));if(d&&typeof d==='object')return d}catch{}
  throw new Problem(400,'Check your submission and try again.');
}
