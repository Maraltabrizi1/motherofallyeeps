'use strict';
const $ = sel => document.querySelector(sel);
const all = sel => [...document.querySelectorAll(sel)];
const groups = {all:'All pictures',art:'Artwork',gadgets:'Custom gadgets',reskins:'Custom reskins',family:'Family pictures'};
// Keep older handmade art in its original location and show it under Artwork.
const artKey=key=>key==='irl'?'art':key;
const original = [
  {src:'pins/family/Family%20portrait.webp',key:'family',title:'Family portrait',alt:'Mother and four Yeeps posing together in the snowy plaza'},
  {src:'round.webp',key:'art',title:'One more round',alt:'Mother clutching a controller and asking for one more round',sticker:true},
  {src:'ice.webp',key:'family',title:'Snow day',alt:'Sunny in a blue snow dress and red bow in Yeeps'},
  {src:'costume.webp',key:'art',title:'Candy stash',alt:'Cutaway design for our real-life blue Yeep costume with a hidden candy pouch'},
  {src:'approved.webp',key:'art',title:'Mom approved',alt:'Mother giving a thumbs up with a green check mark',sticker:true}
];
const ns='http://www.w3.org/2000/svg';
const sparkles=[[7,20,26],[9,24,12],[22,11,13],[45,17,23],[48,13,11],[3,51,12],[6,63,36],[9,66,14],[26,86,15],[39,79,21],[44,83,10],[52,58,15],[50,67,34],[46,44,15],[55,11,12],[83,21,18],[94,35,36],[96,40,16],[89,52,12],[94,64,20],[81,84,14],[55,88,22],[70,8,10],[60,37,9]];
sparkles.forEach(([x,y,size],i)=>{
  let el=document.createElementNS(ns,'svg');
  el.setAttribute('viewBox','0 0 32 36');
  el.style.cssText='left:'+x+'%;top:'+y+'%;width:'+size+'px;color:'+(i%7===0?'#fff294':'#fff')+';animation-delay:-'+i*.7+'s';
  el.innerHTML='<use href="#star"/>';
  $('#stars').append(el);
});
function theme(dark){
  document.body.classList.toggle('night',dark);
  $('#theme').setAttribute('aria-pressed',String(dark));
  $('#theme use').setAttribute('href',dark?'#sun':'#moon');
  $('#theme').title=dark?'Day mode':'Night mode';
  try{localStorage.setItem('moay-theme',dark?'night':'day')}catch{}
}
try{theme(localStorage.getItem('moay-theme')==='night')}catch{}
$('#theme').onclick=()=>theme(!document.body.classList.contains('night'));
let entries=original, filter='all', page=0, shown=[], cards=[], focusIndex=0, topZ=10, drag, fetched=false;
const capacity=12;
// One row on the freezer, then up to three rows on the lower door.
// Each slot includes room for the magnet and stays clear of the handles.
function pinLayout(total){
  const rows=[
    [], [1], [1,1], [1,2], [2,2], [1,2,2], [2,2,2],
    [2,3,2], [2,3,3], [3,3,3], [2,3,3,2], [3,3,3,2], [3,3,3,3]
  ][total];
  const levels=[[],[17],[17,66],[17,50,82],[14.3,39.7,63.8,87.3]][rows.length];
  const turns=[-5,5,-4,6,-6,4,5,-4,6,-5,4,-5];
  const spots=[];
  rows.forEach((n,row)=>{
    const centers=[[],[53],[33,74],[25.2,53.5,81.8]][n];
    const size=n===3||rows.length===4?24.1:n===1?35.5:34;
    centers.forEach(x=>spots.push({x,y:levels[row],width:size,angle:turns[spots.length]*(size<25 ? .68 : 1)}));
  });
  return spots;
}
const filters=$('.filters'), board=$('.pins'), light=$('#lightbox'), desk=$('#desk');
const fan=$('#fan'),fanAPI='https://motherofallyeeps-fridge.vercel.app/api/fridge';
const awardRoutes={'#submit-gadget':'gadgets','#submit-reskin':'reskins'};
let hallHash='#hall';
function prizeNote(){
  const eligible=['reskins','gadgets'].includes($('#fan-category').value);
  $('#fan-gold').hidden=!eligible;
  $('#fan-heading').textContent=eligible&&awardRoutes[location.hash]?'Enter the Golden Magnet':'Submit to Mother’s Fridge';
}
$('#fan-category').onchange=prizeNote;
function setPage(){
  const awardCategory=awardRoutes[location.hash];
  const isDesk=location.hash==='#post',isFan=location.hash==='#submit'||!!awardCategory;
  const fridge=isDesk||location.hash==='#submit'||location.hash==='#fridge';
  const hall=!!awardCategory||/^#hall(?:-\d{4}-\d{2})?$/.test(location.hash);
  if(!awardCategory)hallHash=hall?location.hash:'#hall';
  $('#home').hidden=fridge||hall;$('#fridge').hidden=!fridge;$('#manage').hidden=!fridge;
  document.body.classList.toggle('in-hall',hall);
  $('#hall').hidden=!hall;
  if($('#exhibit').open)$('#exhibit').close();
  if(hall)hallOfFame.open(hallHash.slice(6));else hallOfFame.leave();
  all('nav a').forEach(a=>a.removeAttribute('aria-current'));
  $(hall?'#hall-link':fridge?'#fridge-link':'#home-link').setAttribute('aria-current','page');
  document.title=hall?'Hall of Fame • Mother of All Yeeps':fridge?'Mother’s Refrigerator • Mother of All Yeeps':'Mother of All Yeeps';
  if(light.open) light.close();
  if((fridge||hall)&&!fetched){fetched=true;loadGallery()}
  if(!isDesk&&desk.open) desk.close();
  if(!isFan&&fan.open)fan.close();
  if(isDesk&&!desk.open)desk.showModal();
  if(isFan&&!fan.open){
    $('#fan-category').value=awardCategory||(filter==='all'?'art':filter);
    $('#done').textContent=awardCategory?'Back to the hall':'Back to the fridge';
    prizeNote();
    fan.showModal();fan.scrollTop=0;
  }
  if(!isDesk&&!isFan)window.scrollTo(0,0);
}
for(let [key,label] of Object.entries(groups)){
  let b=document.createElement('button');b.textContent=label;b.dataset.key=key;
  b.onclick=()=>{filter=key;page=0;render()};
  filters.append(b);
  if(key!=='all')$('#category').add(new Option(label,key));
}
async function loadGallery(){
  const community=fetch(fanAPI,{signal:AbortSignal.timeout(12000)})
    .then(r=>r.ok?r.json():null).catch(()=>null);
  try{
    const response=await fetch('./gallery.json',{cache:'no-cache'});
    if(!response.ok)throw Error('Missing gallery');
    const files=await response.json();
    const added=[];
    for(let path of files){
      const match=/^\/pins\/(art|gadgets|reskins|irl|family)\/([^/]+)\.(jpe?g|webp|png|avif)$/i.exec(path);
      if(!match)continue;
      const folder=match[1],key=artKey(folder.toLowerCase()),title=match[2].replace(/^\d{13}--/,'').replace(/[_-]+/g,' ').trim()||groups[key];
      added.push({src:'pins/'+folder+'/'+encodeURIComponent(match[2]+'.'+match[3]),key,title,alt:title});
    }
    entries=added.concat(original.slice(1));render();
  }catch{ $('#status').textContent='Showing the original pictures. Reload to check for newer ones.' }
  const shared=await community;
  if(Array.isArray(shared)&&shared.length){
    const approved=shared.filter(p=>p&&/^[0-9a-f-]{36}$/.test(p.id)&&Object.hasOwn(groups,artKey(p.key))&&p.key!=='all'&&typeof p.title==='string').map(p=>({
      key:artKey(p.key),src:fanAPI+'?image='+p.id,title:p.title,by:p.by,alt:p.title,award:/^20\d{2}-(0[1-9]|1[0-2])$/.test(p.award)?p.award:null
    }));
    entries=approved.concat(entries);render();
    hallOfFame.update(approved.filter(p=>p.award));
  }
}
function place(b,x,y,angle){
  b.style.left=x+'%';b.style.top=y+'%';b.style.setProperty('--turn',angle+'deg');
}
function arrange(shuffle=false){
  const note=board.querySelector('.pin-invite');
  const points=pinLayout(cards.length+(note?1:0));
  if(shuffle){
    for(let i=cards.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [points[i],points[j]]=[points[j],points[i]];
    }
    if(cards.length>1&&cards.every((el,i)=>parseFloat(el.style.left)===points[i].x&&parseFloat(el.style.top)===points[i].y)){
      [points[0],points[1]]=[points[1],points[0]];
    }
  }
  const magnets=note?[...cards,note]:cards;
  board.classList.toggle('packed',magnets.length>9);
  magnets.forEach((el,i)=>{
    const {x,y,width,angle}=points[i];
    el.style.zIndex=i+1;
    el.style.setProperty('--print-width',width+'%');
    el.classList.toggle('small',width<25);
    place(el,x,y,angle);
  });
  if(cards.length&&shuffle)$('#status').textContent='Magnets shuffled.';
}
function render(){
  drag=null;board.replaceChildren();cards=[];
  shown=entries.filter(p=>filter==='all'||p.key===filter);
  const count=Math.max(1,Math.ceil(shown.length/capacity));page=Math.min(page,count-1);
  all('.filters button').forEach(b=>b.setAttribute('aria-pressed',String(filter===b.dataset.key)));
  $('.empty').hidden=shown.length>0;$('.pages').hidden=count<=1;
  $('#count').textContent='Fridge '+(page+1)+' of '+count;
  $('#status').textContent=shown.length+(shown.length===1?' picture in ':' pictures in ')+groups[filter]+'. Set '+(page+1)+' of '+count+'.';
  $('#reset').disabled=!shown.length;
  $('#shuffle').disabled=$('.bottom .handle').disabled=shown.length-page*capacity<2;
  const batch=shown.slice(page*capacity,(page+1)*capacity);
  batch.forEach((photo,i)=>{
    const b=document.createElement('button'),img=new Image(),caption=document.createElement('span');
    b.className='pin'+(photo.sticker?' sticker':'');
    b.setAttribute('aria-label','View '+photo.title);b.title='Open picture or drag to move. Use arrow keys to move.';
    img.src=photo.src;img.alt=photo.alt;img.draggable=false;
    caption.textContent=photo.title;
    if(photo.award){
      const gold=document.createElement('img');gold.src='golden-magnet.webp';gold.className='won';gold.alt='Golden Magnet winner';
      b.setAttribute('aria-label','View Golden Magnet winner '+photo.title);b.append(gold);
    }else if(!photo.sticker)b.append(document.createElement('i'));
    b.append(img);if(!photo.sticker)b.append(caption);
    addMoving(b,()=>showPhoto(page*capacity+i));
    board.append(b);cards.push(b);
  });
  if(batch.length&&batch.length<capacity){
    const invite=document.createElement('a');
    invite.href='#submit';invite.className='pin pin-invite';
    invite.setAttribute('aria-label','Pin yours! Submit a picture to Mother’s Fridge');
    invite.innerHTML='<i></i><svg class="icon" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 6v20M6 16h20"/></svg><span>Pin yours!</span>';
    board.append(invite);
  }
  arrange();
}
function moveCard(b,x,y){
  const xPad=50*b.offsetWidth/board.clientWidth+2.5;
  const yPad=50*b.offsetHeight/board.clientHeight+2.5;
  const clip=(v,pad)=>Math.min(100-pad,Math.max(pad,v));
  b.style.left=Math.max(xPad+10,clip(x,xPad))+'%';
  b.style.top=Math.max(clip(y,yPad),yPad+(b.querySelector('.won')?2:0))+'%';
}
function addMoving(b,open){
  let moved=false;
  b.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    moved=false;b.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,b,x:e.clientX,y:e.clientY,left:parseFloat(b.style.left),top:parseFloat(b.style.top)};
    b.style.zIndex=++topZ;
  };
  b.onpointermove=e=>{
    if(drag?.b!==b||e.pointerId!==drag.id)return;
    let dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!moved&&Math.hypot(dx,dy)<6)return;
    moved=true;b.classList.add('drag');
    moveCard(b,drag.left+dx*100/board.clientWidth,drag.top+dy*100/board.clientHeight);
  };
  b.onlostpointercapture=b.onpointercancel=b.onpointerup=()=>{if(drag?.b===b)drag=null;b.classList.remove('drag')};
  b.onclick=e=>{if(!moved||e.detail===0)open();moved=false};
  b.onkeydown=e=>{
    let dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(!dir)return;
    e.preventDefault();b.style.zIndex=++topZ;
    moveCard(b,parseFloat(b.style.left)+3*dir[0],parseFloat(b.style.top)+3*dir[1]);
  };
}
const treats=['love','peek','cool','mom'].map((n,i)=>({src:n+'.webp',title:['Sending hugs!','I see you!','Too cool','Mom’s here!'][i],alt:'A MotherOfAllYeeps sticker',key:'secret',sticker:true}));
let album=[];
function showPhoto(i,items=shown){
  album=items;focusIndex=(i+album.length)%album.length;
  let p=album[focusIndex];
  $('#full').alt=p.alt;$('#full').src=p.src;
  $('.print').classList.toggle('decal',!!p.sticker);
  $('#title').textContent=p.title;
  $('#type').textContent=(groups[p.key]||'Secret freezer stickers')+(p.by?' · by '+p.by:'');
  if(p.award){
    const a=document.createElement('a');a.href='#hall-'+p.award;a.textContent='View in Hall of Fame';a.className='hall-winner';
    $('#type').append(a);
  }
  $('#earlier').hidden=$('#later').hidden=album.length<2;
  if(!light.open)light.showModal();
}
$('#earlier').onclick=()=>showPhoto(focusIndex-1,album);
$('#later').onclick=()=>showPhoto(focusIndex+1,album);
light.onkeydown=e=>{if(e.key==='ArrowLeft')$('#earlier').click();if(e.key==='ArrowRight')$('#later').click()};
all('dialog').forEach(d=>{
  d.querySelector('.x').onclick=()=>d.close();
  d.onclick=e=>{if(e.target===d){let r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}};
});
$('#reset').onclick=()=>{arrange();$('#status').textContent='Magnets reset.'};
$('#shuffle').onclick=$('.bottom .handle').onclick=()=>arrange(true);
$('.top .handle').onclick=()=>showPhoto(Math.floor(Math.random()*treats.length),treats);
function changePage(delta){
  const count=Math.ceil(shown.length/capacity);
  if(count<2)return;
  page=(page+delta+count)%count;render();
}
$('#prev').onclick=()=>changePage(-1);$('#next').onclick=()=>changePage(1);
render();
window.addEventListener('hashchange',setPage);setPage();

const file=$('#file'),caption=$('#caption'),preview=$('#preview'),prepare=$('#prepare'),upload=$('#upload'),category=$('#category');
let saveURL,change=0;
function update(){
  change++;upload.hidden=$('#instructions').hidden=true;
  prepare.disabled=!file.files.length||!caption.value.trim()||preview.hidden;
  if(saveURL){URL.revokeObjectURL(saveURL);saveURL=null}
}
category.onchange=caption.oninput=update;
file.onchange=async()=>{
  if(preview.src)URL.revokeObjectURL(preview.src);
  preview.hidden=true;update();
  const f=file.files[0];if(!f)return;
  if(f.size>25000000||!['image/jpeg','image/webp','image/png'].includes(f.type)){
    $('#file-note').textContent='Choose a JPEG, PNG or WebP under 25 MB.';return;
  }
  const src=URL.createObjectURL(f);preview.src=src;
  try{await preview.decode();if(preview.src!==src)return;
    if(preview.naturalWidth*preview.naturalHeight>64000000)throw Error();
    preview.hidden=false;
    $('#file-note').textContent='Preview only. Save a copy to remove location metadata and add the caption to the file name.';
    update();
  }catch{if(preview.src===src)$('#file-note').textContent='Can’t read that picture. Try a smaller JPEG or PNG.'}
};
prepare.onclick=()=>{
  const title=caption.value.normalize('NFC').trim().replace(/[^\p{L}\p{N} ’'!()-]+/gu,' ').trim();
  if(!title){$('#file-note').textContent='Use letters or numbers in the caption.';return}
  const canvas=document.createElement('canvas'),ratio=Math.min(1,1920/Math.max(preview.naturalWidth,preview.naturalHeight));
  canvas.width=Math.max(1,Math.round(preview.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(preview.naturalHeight*ratio));
  canvas.getContext('2d').drawImage(preview,0,0,canvas.width,canvas.height);
  update();const id=change;
  canvas.toBlob(blob=>{
    if(change!==id)return;
    if(!blob){$('#file-note').textContent='Couldn’t save this picture. Please try a smaller image.';return}
    const a=document.createElement('a');
    a.href=saveURL=URL.createObjectURL(blob);
    a.download=Date.now()+'--'+title+'.'+(blob.type==='image/webp'?'webp':'png');a.click();
    upload.href='https://github.com/Maraltabrizi1/motherofallyeeps/upload/main/pins/'+category.value;
    upload.hidden=$('#instructions').hidden=false;
    $('#file-note').textContent='Ready to upload to '+groups[category.value]+'. Use the copy named “'+a.download+'”.';
  },'image/webp',.9);
};
desk.onclose=()=>{
  if(location.hash==='#post') history.replaceState(null,'','#fridge');
  if(preview.src)URL.revokeObjectURL(preview.src);
  preview.removeAttribute('src');preview.hidden=true;
  file.value=caption.value='';update();
  $('#file-note').textContent='The preview stays on your device. Save a clean copy before uploading.';
};

const submitForm=$('#submission'),pickFile=$('#fan-file'),thumb=$('#fan-preview'),send=$('#send');
let objectURL='', picture=null, revision=0, submitting=false;
function fanError(message=''){
  const error=$('#fan-error');
  error.textContent=message;error.hidden=!message;
  if(message)error.scrollIntoView({block:'nearest'});
}
function resetPhoto(){
  revision++;
  if(objectURL)URL.revokeObjectURL(objectURL);
  objectURL='';picture=null;thumb.removeAttribute('src');thumb.hidden=true;
  $('#pick').textContent='Choose a picture';
}
async function makeCopy(source){
  if(source.size>12000000||!['image/jpeg','image/png','image/webp'].includes(source.type))
    throw Error('Please choose a JPEG, PNG or WebP up to 12 MB.');
  objectURL=URL.createObjectURL(source);
  const photo=new Image();photo.src=objectURL;
  try{await photo.decode()}catch{throw Error('We couldn’t open that picture. Try a JPEG or PNG.')}
  if(photo.naturalWidth*photo.naturalHeight>48000000||Math.min(photo.naturalWidth,photo.naturalHeight)<32)
    throw Error('Choose a picture at least 32 pixels on each side and up to 48 megapixels.');
  const canvas=document.createElement('canvas');
  for(const limit of [1500,1120,800]){
    const scale=Math.min(1,limit/Math.max(photo.naturalWidth,photo.naturalHeight));
    canvas.width=Math.round(photo.naturalWidth*scale);canvas.height=Math.round(photo.naturalHeight*scale);
    const ctx=canvas.getContext('2d');
    ctx.drawImage(photo,0,0,canvas.width,canvas.height);
    const result=canvas.toDataURL('image/webp',.89);
    if(result.startsWith('data:image/')&&result.length<1940000)return result;
  }
  throw Error('Choose a smaller image so we can send it.');
}
pickFile.onchange=async()=>{
  resetPhoto();fanError();
  const selected=pickFile.files[0],id=revision;
  if(!selected){send.disabled=false;return}
  send.disabled=true;$('#pick').textContent='Preparing picture…';
  try{
    const clean=await makeCopy(selected);
    if(revision!==id)return;
    picture=clean;thumb.src=clean;thumb.hidden=false;
    $('#pick').textContent='Change picture';
  }catch(e){
    if(revision===id){pickFile.value='';resetPhoto();fanError(e.message)}
  }finally{if(!submitting)send.disabled=false}
};
submitForm.onsubmit=async e=>{
  e.preventDefault();
  if(submitting)return;
  fanError();
  if(!picture)return fanError('Choose a picture and wait for its preview.');
  const payload={picture,key:$('#fan-category').value,by:$('#fan-by').value.trim(),
    title:$('#fan-title').value.trim(),permission:$('#fan-permission').checked,website:$('#fan-website').value};
  if(!payload.title)return fanError('Please add a caption.');
  if(location.protocol!=='https:')return fanError('Open https://motherofallyeeps.com/#submit before sending a picture.');
  const current=revision;
  submitting=true;
  for(const c of submitForm.elements)c.disabled=true;
  send.textContent='Sending…';
  try {
    const response=await fetch(fanAPI,{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(payload),credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(40000)});
    const data=await response.json().catch(()=>({}));
    if(current!==revision)return;
    if(!response.ok||data.received!==true){
      fanError(data.error||'Mother’s desk is unavailable. Please try again later.');return;
    }
    submitForm.reset();resetPhoto();submitForm.hidden=true;$('#sent').hidden=false;
    $('#fan-heading').textContent='Thanks for sharing!';
    fan.scrollTop=0;$('#done').focus();
  }catch{
    if(current===revision)fanError('We couldn’t confirm delivery. Check your connection before trying again.');
  }finally{
    submitting=false;for(const c of submitForm.elements)c.disabled=false;send.textContent='Send to Mother';
  }
};
$('#done').onclick=()=>fan.close();
fan.onclose=()=>{
  if(awardRoutes[location.hash])history.replaceState(null,'',hallHash);
  else if(location.hash==='#submit')history.replaceState(null,'','#fridge');
  submitForm.reset();resetPhoto();fanError();submitForm.hidden=false;$('#sent').hidden=true;
  $('#fan-heading').textContent='Submit to Mother’s Fridge';
};
