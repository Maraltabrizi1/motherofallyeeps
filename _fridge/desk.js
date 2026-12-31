'use strict';
const $=s=>document.querySelector(s);
let view='waiting', data={waiting:[],live:[]}, busy=false;
function lock(v){
  busy=v;
  for(const b of document.querySelectorAll('main button'))b.disabled=v||b.classList.contains('approve')&&!b.closest('article').querySelector('img').naturalWidth;
}
async function api(options){
  const r=await fetch('/api/review',{cache:'no-store',...options});
  if(!r.headers.get('content-type')?.includes('application/json'))throw Error('Sign in to Vercel and reload your desk.');
  const result=await r.json();
  if(!r.ok)throw Error(result.error||'Refresh your desk and try again.');
  return result;
}
async function load(msg=''){
  lock(true);$('#status').textContent=msg||'Checking the fridge…';
  try{data=await api();paint();$('#status').textContent=msg}
  catch(e){$('#status').textContent=e.message}
  finally{lock(false)}
}
function paint(){
  const live=view==='live', rows=data[view];
  $('#waiting').textContent='To review ('+data.waiting.length+')';
  $('#live').textContent='On the fridge ('+data.live.length+')';
  for(const tab of ['waiting','live'])$('#'+tab).setAttribute('aria-pressed',String(tab===view));
  $('#cards').replaceChildren();
  $('#hint').textContent=live?'Approved fan pictures. Removing one takes it off the public fridge. Owner pictures uploaded through GitHub are managed separately.':'Check for real faces, full names, chat, school logos and contact details. Approved pictures, captions and nicknames are public. Unreviewed pictures expire after 30 days.';
  if(!rows.length){
    const empty=document.createElement('p');empty.textContent=live?'No fan pictures pinned yet.':'You’re all caught up. New submissions will appear here.';$('#cards').append(empty);
  }
  for(const row of rows){
    const card=$('#card').content.firstElementChild.cloneNode(true), el=s=>card.querySelector(s);
    const img=el('img'), title=el('input'), by=el('.by'), key=el('select');
    img.onload=()=>{if(!busy)el('.approve').disabled=false};
    img.onerror=()=>{el('.approve').disabled=true;el('small').textContent='Picture unavailable. Refresh to try again.'};
    img.alt=row.title;img.src='/api/review?image='+encodeURIComponent(row.id)+(live?'&pinned=1':'');
    el('.preview').onclick=()=>{$('#enlarge img').src=img.src;$('#enlarge').showModal()};
    el('small').textContent=(live?'Pinned ':'Sent ')+new Date(row.created).toLocaleString();
    title.value=row.title;by.value=row.by;key.value=row.key;
    title.disabled=by.disabled=key.disabled=el('.approve').hidden=live;
    el('.remove').textContent=live?'Remove from fridge':'Reject';
    el('.approve').onclick=()=>{if(!title.reportValidity()||!title.value.trim())return;decide({action:'approve',id:row.id,title:title.value,by:by.value,key:key.value})};
    el('.remove').onclick=()=>decide({action:live?'unpin':'reject',id:row.id,title:row.title});
    $('#cards').append(card);
  }
}
function decide(d){
  if(busy)return;
  const dialog=$('#decision'),confirming=d.action==='approve',unpin=d.action==='unpin';
  $('#decision h2').textContent=confirming?'Pin this publicly?':unpin?'Remove this picture?':'Reject this submission?';
  $('#decision p').textContent=confirming?'Everyone will see “'+d.title+'”'+(d.by?' by '+d.by:'')+' and its picture.':'This will delete “'+d.title+'” and its picture from '+(unpin?'the fridge.':'the inbox.');
  $('#yes').textContent=confirming?'Pin publicly':unpin?'Remove':'Reject';
  dialog.returnValue='';
  dialog.onclose=async()=>{
    if(dialog.returnValue!=='yes'||busy)return;
    lock(true);$('#status').textContent='Saving…';
    try{
      await api({method:'POST',headers:{'Content-Type':'application/json','X-Fridge-Review':'1'},body:JSON.stringify(d)});
      await load(confirming?'Pinned! Refresh the fridge in a few seconds to see it.':unpin?'Picture removed.':'Submission rejected.');
    }catch(e){$('#status').textContent=e.message;lock(false)}
    $('#status').scrollIntoView({block:'nearest'});
  };
  dialog.showModal();
}
$('#enlarge button').onclick=()=>$('#enlarge').close();
for(const id of ['waiting','live'])$('#'+id).onclick=()=>{view=id;$('#status').textContent='';paint()};
$('#refresh').onclick=()=>load();
load();
