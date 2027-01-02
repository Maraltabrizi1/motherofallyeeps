'use strict';
const hallOfFame=(()=>{
  const find=s=>document.querySelector(s);
  const room=find('#hall-room'), scene=find('#hall-scene'), detail=find('#exhibit');
  const intro={
    id:'prize',title:'The Golden Magnet',credit:'Mother’s monthly award',src:'golden-magnet.webp',
    note:find('#award-description').textContent
  };
  const judge={
    id:'mother',title:'Mother of All Yeeps',credit:'Meet your judge',src:'mother.webp?v=4',
    note:'“Show me the gadget I didn’t know I needed, or a reskin so funny I have to try it.”'
  };
  const entry={
    id:'entry',title:'Your creation here',credit:'Gadgets & reskins',
    note:'Take a clear screenshot of your original creation in Yeeps. Send it to Mother’s Fridge under Custom gadgets or Custom reskins. Add your Yeeps nickname if you’d like credit.'
  };
  find('#hall-enter').append(find('.award-sign .award-actions').cloneNode(true));
  let route='',active=false,items=[intro,entry,judge],focus=0,position=0,raf=0,panels=new Map(),gesture,swiped=false;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  const wrap=n=>((n%items.length)+items.length)%items.length;
  const month=key=>new Date(key+'-01T12:00:00Z').toLocaleString('en-US',{month:'long',year:'numeric',timeZone:'UTC'});
  function fridgeModel(){
    return find('.hero .mini-fridge').cloneNode(true);
  }
  const entryFridge=fridgeModel();
  entryFridge.hidden=true;
  find('.exhibit-picture').append(entryFridge);
  function panel(i){
    const item=items[wrap(i)];
    const el=document.createElement('div');
    el.className='bay';el.dataset.index=i;
    el.innerHTML=`
      <div class="beam"></div>
      <div class="bulbs"><i></i><i></i><i></i><i></i><i></i></div>
      <div class="hedge"><i></i><i></i><i></i><i></i><i></i></div>
      <div class="wall">
        <div class="cap"></div><div class="well"></div><div class="lintel"></div>
        <div class="case">
          <div class="canvas"><img draggable="false" alt=""></div>
          <i></i><i></i><i></i><i></i>
        </div>
        <div class="stand"></div>
        <div class="brass"><b></b><span></span></div>
      </div>
      <div class="rail"><i></i><svg viewBox="0 0 360 60" preserveAspectRatio="none">
        <path d="M6 8 60 30 120 44 180 49 240 44 300 30 354 8" stroke="#802f3a" stroke-width="9" fill="none"/>
        <path d="M6 6 60 28 120 42 180 47 240 42 300 28 354 6" stroke="#df615c" stroke-width="6" fill="none"/>
      </svg><i></i></div>`;
    if(item.id==='entry')el.querySelector('img').replaceWith(fridgeModel());
    else el.querySelector('img').src=item.src;
    el.querySelector('.canvas').classList.add(item.award?'winner':item.id);
    el.querySelector('b').textContent=item.title;
    el.querySelector('.brass span').textContent=item.credit;
    scene.append(el);panels.set(i,el);
    return el;
  }
  function draw(){
    const first=Math.ceil(position-1.92),last=Math.floor(position+1.92);
    for(const [k,el] of panels)if(k<first||k>last){el.remove();panels.delete(k)}
    for(let i=first;i<=last;i++){
      const d=i-position,el=panels.get(i)||panel(i);
      // Each wall spans one side of a twelve-sided room. Rotate around its centre.
      el.style.transform='translateZ(var(--radius)) rotateY('+(-30*d)+'deg) translateZ(calc(-1 * var(--radius)))';
      el.style.setProperty('--shade',Math.min(.48,Math.abs(d)*.24));
      el.classList.toggle('current',i===focus);
    }
    // The open view beyond the booths moves more slowly than the tiled floor.
    find('#hall-ceiling').style.setProperty('--drift',(-position*14)+'%');
    find('#hall-floor').style.setProperty('--slide',-position);
  }
  function describe(){
    const current=items[wrap(focus)];
    find('#hall-status').textContent=current.title+'. '+current.credit+'. Frame '+(wrap(focus)+1)+' of '+items.length+'.';
    find('#hall-count').textContent=(wrap(focus)+1)+' / '+items.length;
    find('#hall-open').setAttribute('aria-label','View frame: '+current.title);
  }
  function reset(n){
    cancelAnimationFrame(raf);raf=0;scene.replaceChildren();panels.clear();
    focus=position=Math.max(0,n);describe();draw();
  }
  function move(amount){
    if(!active||detail.open)return;
    cancelAnimationFrame(raf);
    const start=position;
    focus+=amount;
    if(Math.abs(focus-position)>2)position=focus-amount;
    const from=Math.abs(focus-start)>2?position:start;
    describe();
    const t0=performance.now();
    function tick(now){
      const u=reduced.matches?1:Math.min(1,(now-t0)/650);
      position=from+(focus-from)*(.5-.5*Math.cos(Math.PI*u));
      draw();
      if(u<1)raf=requestAnimationFrame(tick);
      else{raf=0;position=focus}
    }
    tick(t0);
  }
  function show(){
    const item=items[wrap(focus)];
    const img=find('#exhibit-image');
    img.hidden=item.id==='entry';entryFridge.hidden=!img.hidden;
    if(!img.hidden){img.src=item.src;img.alt=item.title;}
    find('#exhibit-date').textContent=item.award?month(item.award)+' · Golden Magnet winner':item.credit;
    find('#exhibit-name').textContent=item.title;
    find('#exhibit-credit').textContent=item.award?
      (item.by?'Created by '+item.by:'Anonymous creator')+' · '+(item.key==='gadgets'?'Custom gadget':'Custom reskin'):item.note;
    detail.showModal();
  }
  find('#hall-open').onclick=show;
  find('#hall-prev').onclick=()=>move(-1);
  find('#hall-next').onclick=()=>move(1);
  document.addEventListener('keydown',e=>{
    if(!active||e.altKey||e.ctrlKey||e.metaKey||find('dialog[open]')||e.defaultPrevented)return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();move(e.key==='ArrowRight'?1:-1)}
  });
  scene.onclick=e=>{
    if(swiped||raf)return;
    const el=e.target.closest('.bay');if(!el)return;
    const diff=Number(el.dataset.index)-focus;
    if(diff)move(Math.sign(diff));else show();
  };
  room.addEventListener('pointerdown',e=>{
    swiped=false;
    if(!e.isPrimary||e.button!==0||e.target.closest('button,a'))return;
    gesture={x:e.clientX,y:e.clientY,id:e.pointerId};
  });
  room.addEventListener('pointerup',e=>{
    if(!gesture||gesture.id!==e.pointerId)return;
    const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;gesture=null;
    if(Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy)*1.4){swiped=true;move(dx<0?1:-1)}
  });
  room.addEventListener('pointercancel',()=>{gesture=null});
  function start(){
    const selected=route?items.findIndex(t=>t.award===route):0;
    reset(selected);
  }
  return {
    open(target){if(active&&target===route)return;active=true;route=target;start()},
    leave(){if(!active)return;active=false;cancelAnimationFrame(raf);raf=0;scene.replaceChildren();panels.clear()},
    update(rows){
      const current=items[wrap(focus)].id;
      const winners=rows.sort((a,b)=>b.award.localeCompare(a.award)).map(p=>({...p,id:p.award,credit:month(p.award)+' · '+(p.by||'Anonymous')}));
      items=[...winners,intro,entry,judge];
      if(active){
        if(route||current===intro.id&&!detail.open)start();
        else reset(items.findIndex(t=>t.id===current));
      }
    }
  };
})();
