(() => {
 'use strict';
 const el = key => document.getElementById('kr-nb-' + key);
 const zone = document.getElementById('notebook');
 const dialog = el('editor'), form = el('form');
 if (!zone || !dialog || !form) return;
 const art=window.KRFantasyArt, pointers=el('canvas');
 const ctx=pointers.getContext('2d',{willReadFrequently:true}), view=el('view').getContext('2d',{willReadFrequently:true}), guideCtx=el('guide-canvas').getContext('2d');
 if (!art || !ctx || !view || !guideCtx || typeof dialog.showModal !== 'function') return;
 const {W,H,draw}=art, PAINT_LIMIT=360, POINT_LIMIT=16000, DRAFT='kr-fantasy-draft-v1', LOCAL='kr-fantasy-local-v1';
 const cacheCanvas=document.createElement('canvas');cacheCanvas.width=W;cacheCanvas.height=H;
 const cache=cacheCanvas.getContext('2d',{willReadFrequently:true});
 const labels = {art:'Рисунок',anime:'Аниме',donghua:'Дунхуа',game:'Игра'};
 const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
 const sample={id:'sample',title:'Нарисуй мир, где сбываются мечты',author:'Код Райдо',kind:'art',open:true};
 let list=[], index=0, book=null, session='', isShared=false, version=0, isBusy=false, loaded=false, draftTimer=0, focusFrom=null;
 let strokes=[], base=[], active=null, color='#25203d', tool='pen', parent=null, history=[], redo=[], selected='cat', lesson=null;
 const $local = { get(k, fallback) {try{return JSON.parse(localStorage.getItem(k))??fallback;}catch{return fallback;}}, set(k,v) {try{localStorage.setItem(k,JSON.stringify(v));return true;}catch{return false;}}, remove(k){try{localStorage.removeItem(k);}catch{}} };
 const announce = msg => {el('notice').textContent=msg;};
 const status = msg => {el('status').textContent=msg;};
 const compact = str => str.trim().replace(/\s+/gu,' ');
 const onScreen=new IntersectionObserver(entries=>{for(const it of entries)it.target.classList.toggle('kr-nb-lit',it.isIntersecting&&!motion.matches);});
 onScreen.observe(zone);
 const hero=document.getElementById('home'); if(hero)onScreen.observe(hero);
 const example=[
  {c:'#6b44a4',w:4,p:[176,508,246,376,285,342,350,240,379,189,402,232,452,285,508,374,552,318,601,263,679,343,709,328,809,488]},
  {c:'#6b44a4',w:3,p:[176,508,262,492,320,507,386,502,456,517,512,497,596,502,648,487,708,496,809,488]},
  {c:'#356b9c',w:2,p:[214,528,314,541,442,532,595,543,734,525,808,514]},
  {c:'#356b9c',w:3,p:[488,390,467,414,520,422,503,451,550,456,527,483]},
  {c:'#ce9d29',w:4,p:[699,141,704,167,725,174,704,179,699,201,693,179,673,173,693,167,699,141]},
  {c:'#c64c73',w:3,p:[294,130,298,146,315,150,298,154,294,170,290,154,274,150,290,146,294,130]},
  {c:'#6b44a4',w:5,p:[585,142,800,208]},
  {c:'#ce9d29',w:3,p:[760,126,762,139,775,141,762,144,760,157,757,144,744,141,757,138,760,126]},
 ];
 function changePage(animate=true) {
  const turn=++version;
  const entry=index===0?null:list[index-1];
  book=null;
  el('prev').disabled=index===0;
  el('next').disabled=!loaded||index>=list.length;
  el('type').textContent=entry?'ЛИСТ '+String(index).padStart(2,'0')+' · '+(labels[entry.kind]??'Рисунок').toUpperCase():'ЛИСТ 00 · ОБЛОЖКА';
  el('badge').textContent=entry?(entry.open?'✦ МОЖНО ДОРИСОВАТЬ':'• ТОЛЬКО ПРОСМОТР'):'✦ КОД РАЙДО';
  el('count').textContent=index ? index+' / '+list.length : 'Обложка'+(list.length?' · '+list.length+' л.':'');
  el('caption').textContent=entry?.title|| (entry?'Лист без названия':'С чего начнётся следующая песня?');
  el('signature').textContent=entry? (entry.author||'Аноним')+(entry.parent?' · Дорисовка':'')+(entry.id.startsWith('local-')?' · Только на этом устройстве':'') : 'Обложка общей тетради · Код Райдо';
  el('view').hidden=!entry; el('cover').toggleAttribute('hidden',!!entry);
  el('remix').hidden=true;
  el('report').hidden=!entry||entry.id==='sample'||entry.id.startsWith('local-')||!isShared;
  if(entry&&isShared) el('report').href='mailto:kodraido@gmail.com?subject='+encodeURIComponent('Тетрадь фантазий: жалоба на лист '+entry.id);
  if(animate){const page=zone.querySelector('.kr-nb-page');page.classList.remove('kr-nb-turn');void page.offsetWidth;page.classList.add('kr-nb-turn');}
  if(!entry) return;
  draw(view,[]);
  const show=async p=>{
   if(turn!==version||!p)return;
   try{if(!art.inkReady(p.strokes))await art.prepare(p.strokes);}
   catch{if(turn===version)el('signature').textContent='Контур не загрузился. Перелистни и попробуй снова.';return;}
   if(turn!==version)return;book=p;draw(view,p.strokes);el('remix').hidden=!p.open;
  };
  if(entry.id==='sample') {show({...sample,strokes:example});return;}
  if(!isShared||entry.strokes){show(entry);return;}
  call('?id='+encodeURIComponent(entry.id)).then(d=>show(d.page)).catch(()=>{
   if(turn===version) el('signature').textContent='Лист не загрузился. Перелистни и попробуй снова.';
  });
 }
 async function call(query='', body) {
  const options={cache:'no-store',signal:AbortSignal.timeout(8500)};
  if(body)Object.assign(options,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const res=await fetch('/api/fantasy'+query,options);
  const object=await res.json();
  if(!res.ok) throw new Error(object.message||'Запрос не прошёл');
  return object;
 }
 let initial=false;
 async function load() {
  if(initial) return;initial=true;
  announce('Загружаем страницы…');
  try {
   const data=await call();
   if(!Array.isArray(data.pages)||typeof data.session!=='string') throw Error('Нет общего альбома');
   isShared=true; session=data.session; list=[...data.pages,...$local.get(LOCAL,[]),sample];
   announce(data.pages.length ? '' : 'Общая тетрадь пока пуста. После обложки есть пример от Код Райдо.');
  } catch {
   list=[...$local.get(LOCAL,[]),sample];
   announce('Режим черновиков: листы здесь сохраняются только в этом браузере.');
  } finally {loaded=true;changePage(false);if(dialog.open) updateMode();}
 }
 function updateMode(){
  el('publish').firstChild.textContent=(!loaded?'Подключаем тетрадь…':isShared?'Опубликовать лист':'Сохранить в этом браузере')+' ';
  el('publish').disabled=!loaded||isBusy||preparing||inkError;
  el('editor').querySelector('.kr-nb-rules').textContent=isShared
   ? 'Опубликованные листы видны всем. Не оставляй личные данные и не публикуй оскорбления или материалы 18+.'
   : 'Этот режим не публикует листы в интернете. Можно сохранить их в браузере или скачать PNG.';
 }
 function editor(p=null){
  if(isBusy)return;
  void load();
  const draft=p?null:$local.get(DRAFT,null);
  focusFrom=document.activeElement;
  form.reset(); parent=p && p.id!=='sample' && !(isShared&&p.id.startsWith('local-'))?p.id:null;
  base=p?JSON.parse(JSON.stringify(p.strokes)):[];
  strokes=(!p&&Array.isArray(draft?.strokes))?draft.strokes:[];
  active=null;history=Array.isArray(draft?.history)&&draft.history.every(n=>Number.isInteger(n)&&n>0)&&draft.history.reduce((sum,n)=>sum+n,0)===strokes.length?draft.history:strokes.map(()=>1);redo=[];
  setTool('pen');setColor('#25203d');pan=null;applyZoom(0);el('opacity-value').textContent='100%';el('library').open=false;toggleFocus(false);showGuide(draft?.lesson??null);
  el('editor-title').textContent=p?'Дорисовываем лист':draft?'Твой черновик':'Чистый лист';
  el('kind').value=p?.kind??draft?.kind??'art';el('idea').value=p?.title??draft?.title??'';el('author').value=draft?.author??'';el('open').checked=Boolean(draft?.open);
  updateMode();status(p?'Оригинал не изменится. Сохранится отдельная версия.':'');
  dialog.showModal();loadEditorInk();el('editor-title').focus();
 }
 function draftSoon() {
  if(parent||base.length) return;
  clearTimeout(draftTimer);
  draftTimer=setTimeout(()=>{if(!dialog.open)return;saveDraft();},240);
 }
 const collect=()=>({title:compact(el('idea').value),author:compact(el('author').value),kind:el('kind').value,open:el('open').checked,parent,strokes:base.concat(strokes)});
 function rebuild(){
  draw(cache,base.concat(strokes));
  redraw();
 }
 function redraw(){
  ctx.clearRect(0,0,W,H);ctx.drawImage(cache.canvas,0,0);
  if(active) art.mark(ctx,active.mark);
  el('undo').disabled=!strokes.length;
  el('redo').disabled=!redo.length;
  el('clear').disabled=!strokes.length;
 }
 function pointCount(){return base.concat(strokes).reduce((s,a)=>s+a.p.length/2,0);}
 const at=ev=>{
  const box=pointers.getBoundingClientRect();
  return [Math.max(0,Math.min(W-1,Math.round((ev.clientX-box.left)*W/box.width))),Math.max(0,Math.min(H-1,Math.round((ev.clientY-box.top)*H/box.height)))];
 };
 function addGroup(group){
  if(strokes.length+base.length+group.length>PAINT_LIMIT||
     pointCount()+group.reduce((sum,m)=>sum+m.p.length/2,0)>POINT_LIMIT){
   status('Лист заполнен. Скачай его или начни новый.');return false;
  }
  strokes.push(...group); history.push(group.length);redo=[];
  for(const entry of group)art.mark(cache,entry);redraw();draftSoon();return true;
 }
 const viewport=el('viewport'), zoomStops=[1,1.5,2,3];
 let zoomAt=0, pan=null;
 function applyZoom(next){
  const old=zoomStops[zoomAt];
  const cx=(viewport.scrollLeft+viewport.clientWidth/2)/old;
  const cy=(viewport.scrollTop+viewport.clientHeight/2)/old;
  zoomAt=Math.max(0,Math.min(zoomStops.length-1,next));
  const now=zoomStops[zoomAt];
  el('drawing').style.setProperty('--kr-cine-zoom',String(now));
  viewport.scrollLeft=cx*now-viewport.clientWidth/2;viewport.scrollTop=cy*now-viewport.clientHeight/2;
  el('zoom-out').disabled=!zoomAt;el('zoom-in').disabled=zoomAt===zoomStops.length-1;
  el('zoom-value').textContent=Math.round(now*100)+'%';
  dialog.querySelector('[data-nb-tool="pan"]').disabled=!zoomAt;
  if(!zoomAt&&tool==='pan')setTool('pen');
 }
 el('zoom-in').onclick=()=>applyZoom(zoomAt+1);
 el('zoom-out').onclick=()=>applyZoom(zoomAt-1);
 el('zoom-value').onclick=()=>applyZoom(0);
 el('opacity').addEventListener('input',()=>{el('opacity-value').textContent=el('opacity').value+'%';});
 function takeColor(p){
  const sampled=cache.getImageData(p[0],p[1],1,1).data;
  if(!sampled[3]){status('На этом месте нет краски. Коснись цветного участка.');return;}
  const hex='#'+Array.from(sampled.slice(0,3)).map(x=>x.toString(16).padStart(2,'0')).join('');
  setColor(hex);setTool('pen');status('Цвет взят с листа.');
 }
 let preparing=false, inkError=false, readyToken=0;
 function loadEditorInk(){
  const mine=++readyToken, records=base.concat(strokes);
  preparing=!art.inkReady(records);inkError=false;
  el('download').disabled=preparing;updateMode();
  if(!preparing){rebuild();return;}
  status('Открываю контур…');rebuild();
  art.prepare(records).then(()=>{
   if(mine!==readyToken||!dialog.open)return;
   preparing=false;el('download').disabled=false;updateMode();rebuild();status('');
  }).catch(()=>{
   if(mine!==readyToken||!dialog.open)return;
   preparing=false;inkError=true;updateMode();rebuild();
   status('Контур не загрузился. Закрой лист и открой его снова: черновик сохранится.');
  });
 }
 function brushWidth(){return Math.max(2,Math.min(40,Number(el('size').value)||8));}
 pointers.addEventListener('pointerdown',ev=>{
  if(isBusy||preparing||inkError||active||pan||ev.button!==0)return;
  ev.preventDefault();
  if(tool==='pan'){
   pointers.setPointerCapture(ev.pointerId);
   pan={id:ev.pointerId,x:ev.clientX,y:ev.clientY,left:viewport.scrollLeft,top:viewport.scrollTop};
   el('drawing').dataset.drag='true';return;
  }
  const p=at(ev);
  if(tool==='pick'){takeColor(p);return;}
  if(tool==='fill'){
   if(base.concat(strokes).filter(a=>a.b==='fill').length>=32){status('На одном листе до 32 заливок. Можно отменить одну и выбрать другой цвет.');return;}
   const rgba=cache.getImageData(p[0],p[1],1,1).data;
   if(rgba[3]===255&&'#'+Array.from(rgba.slice(0,3)).map(x=>x.toString(16).padStart(2,'0')).join('')===color)return;
   addGroup([{b:'fill',c:color,w:2,p}]);return;
  }
  if(strokes.length+base.length>=PAINT_LIMIT||pointCount()>=POINT_LIMIT){status('Лист заполнен. Скачай его или начни новый.');return;}
  pointers.setPointerCapture(ev.pointerId);
  const mark={c:tool==='eraser'?null:color,w:brushWidth(),p};
  if(tool==='pen')mark.b=el('brush').value;
  if(tool==='shape')mark.b='shape';
  if((tool==='shape'||tool==='pen')&&el('opacity').value!=='100')mark.o=Number(el('opacity').value);
  active={id:ev.pointerId,mark,origin:p,mode:tool,total:pointCount()+1};redraw();
 });
 function move(ev){
  if(pan?.id===ev.pointerId){ev.preventDefault();viewport.scrollLeft=pan.left+pan.x-ev.clientX;viewport.scrollTop=pan.top+pan.y-ev.clientY;return;}
  if(active?.id!==ev.pointerId)return;
  ev.preventDefault();
  const moves=ev.getCoalescedEvents?.()||[];
  if(active.mode==='shape'){
   const points=art.shape(el('shape').value,active.origin,at(ev));
   if(pointCount()+points.length/2<=POINT_LIMIT)active.mark.p=points;
  }else{
   const p=active.mark.p;
   for(const e of (moves.length?moves:[ev])) {
    if(active.total>=POINT_LIMIT)break;
    const [x,y]=at(e);if(Math.hypot(x-p.at(-2),y-p.at(-1))<2.1)continue;
    p.push(x,y);active.total++;
   }
  }
  redraw();
 }
 pointers.addEventListener('pointermove',move);
 function finish(ev){
  if(pan?.id===ev.pointerId){pan=null;delete el('drawing').dataset.drag;return;}
  if(active?.id!==ev.pointerId)return;
  if(ev.type==='pointerup'&&active.mode==='shape')move(ev);
  const {mark}=active;active=null;addGroup([mark]);
 }
 for(const evt of ['pointerup','pointercancel','lostpointercapture'])pointers.addEventListener(evt,finish);
 function setColor(c){
  color=c;el('color').value=c;
  for(const b of dialog.querySelectorAll('[data-nb-color]')) b.setAttribute('aria-pressed',String(b.dataset.nbColor===c));
 }
 const toolHints={pen:'Рисуй пальцем, мышью или стилусом.',fill:'Коснись области внутри контура. Если в линии есть щель, цвет разольётся на фон.',shape:'Потяни от одного угла фигуры к другому. Круг и звезда впишутся в выбранную область.',eraser:'Проведи по штриху, чтобы стереть его.',pan:'Потяни лист, чтобы добраться до нужной детали.',pick:'Коснись краски на листе: кисть возьмёт этот цвет.'};
 function setTool(next){
  tool=next;el('drawing').dataset.mode=next;
  for(const b of dialog.querySelectorAll('[data-nb-tool]')) b.setAttribute('aria-pressed',String(b.dataset.nbTool===next));
  el('brush-option').hidden=next!=='pen';el('shape-option').hidden=next!=='shape';el('size-option').hidden=!['pen','eraser','shape'].includes(next);el('opacity-option').hidden=!['pen','shape'].includes(next);
  el('tool-hint').textContent=toolHints[next]+(next==='fill'&&lesson?' Бледная подсказка не держит заливку: сначала обведи контур.':'');
 }
 for(const b of dialog.querySelectorAll('[data-nb-tool]'))b.addEventListener('click',()=>setTool(b.dataset.nbTool));
 for(const b of dialog.querySelectorAll('[data-nb-color]'))b.addEventListener('click',()=>{setColor(b.dataset.nbColor);if(tool==='eraser')setTool('pen');});
 el('color').addEventListener('input',e=>{setColor(e.target.value);if(tool==='eraser')setTool('pen');});
 function undoOne(){
  if(isBusy||active||!strokes.length)return;
  const n=history.pop()??1;redo.push(strokes.splice(-n));rebuild();draftSoon();
 }
 function redoOne(){
  if(isBusy||active||!redo.length)return;
  const group=redo.pop();strokes.push(...group);history.push(group.length);rebuild();draftSoon();
 }
 el('undo').onclick=undoOne; el('redo').onclick=redoOne;
 el('clear').onclick=()=>{if(!isBusy&&confirm('Убрать все твои штрихи с этого листа?')){strokes=[];history=[];redo=[];rebuild();draftSoon();}};
 function toggleFocus(on,focusBack=false){
  dialog.classList.toggle('kr-art-max',on);
  el('focus').setAttribute('aria-pressed',String(on));
  el('focus').textContent=on?'⛶ Свернуть':'⛶ На весь экран';
  el('focus-footer').hidden=!on;el('publish-panel').hidden=on;
  dialog.scrollTop=0;
  if(focusBack&&!on)el('focus').focus({preventScroll:true});
 }
 el('focus').onclick=()=>toggleFocus(!dialog.classList.contains('kr-art-max'));
 el('finish').onclick=()=>toggleFocus(false,true);
 dialog.addEventListener('keydown',e=>{
  if(!dialog.open)return;
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!/input|textarea|select/i.test(e.target.tagName)){
   e.preventDefault();e.shiftKey?redoOne():undoOne();
  }
 });
 const svgNS='http://www.w3.org/2000/svg';
 const levels={easy:'Основы',mid:'Персонажи',scene:'Сюжетные сцены',songs:'По песням'};
 const starterLevels={cat:'easy',house:'easy',eye:'mid'};
 const templates={};
 const layerPromises={};
 let libraryLevel='easy', libraryCat='', limit=6, requestSerial=0, libraryDirty=false;
 const labelCat={cat:'Персонажи',house:'Миры',eye:'Детали'};
 for(const [key,de] of Object.entries(art.configs))templates[key]={...de,key,level:starterLevels[key],cat:labelCat[key]};
 for(const [key,de] of Object.entries(art.plates))templates[key]={...de,key,level:'songs',plate:true,paths:[{b:'plate',a:key,c:'#2b2235',w:2,p:[0,0]}]};
 const normalized=s=>s.toLocaleLowerCase('ru').replace(/ё/g,'е').trim();
 const templateOrder={easy:['cat','house','fox-mask','eye-spark','chibi-mage','portal-gate'],mid:['eye','herbalist','sky-mail','frost-runner','prince-steel','night-dj'],scene:['last-train','neon-courier','thousand-gates','snowbound-sword','ice-duel','sakura-echo'],songs:["naruto-valley","shadow-rise","butler-contract","last-light","saint-stand","franxx-memory","liam-bridge","sword-home","shadow-king","snow-melts"]};
 async function loadLevel(level){
  if(!layerPromises[level]){
   const files=level==='scene'?['scene-1','scene-2','scene-3']:[level];
   layerPromises[level]=Promise.all(files.map(file=>fetch('/data/fantasy/'+file+'.json?v=atlas1',{signal:AbortSignal.timeout(14000)})
    .then(r=>{if(!r.ok)throw Error('Не удалось загрузить шаблоны');return r.json();})))
   .then(groups=>{
    const rows=groups.flat();
    if(!Array.isArray(rows)||rows.length!==({easy:28,mid:29,scene:30})[level])throw Error('Неполная коллекция');
    for(const entry of rows){
     if(!entry||typeof entry.id!=='string'||!Array.isArray(entry.paths)||templateOrder[level]===undefined)throw Error('Некорректный шаблон');
     const stages=entry.paths.map(([w,s,p])=>({w,s,p,c:'#523d70',b:'shape'}));
     templates[entry.id]={...entry,key:entry.id,level,stages,paths:stages.map(({s,...v})=>v),guide:[]};
    }
   }).catch(error=>{delete layerPromises[level];throw error;});
  }
  return layerPromises[level];
 }
 function templateCard(def){
  const b=document.createElement('button');b.type='button';b.dataset.template=def.key;
  b.setAttribute('aria-pressed',String(def.key===selected));b.setAttribute('aria-label',def.name+' · '+def.cat);
  let thumbnail;
  if(def.plate){const photo=document.createElement('img');photo.src=art.plateURL(def.key,true);photo.alt='';photo.width=400;photo.height=258;photo.loading='lazy';thumbnail=photo;}else{
  const svg=document.createElementNS(svgNS,'svg');svg.setAttribute('viewBox','0 0 1024 660');svg.setAttribute('aria-hidden','true');
  // Group paths by stroke weight so complex thumbnails have only a handful of SVG nodes.
  const chunks=new Map();
  for(const a of def.paths){
   const key=a.w;
   if(!chunks.has(key))chunks.set(key,[]);
   chunks.get(key).push('M'+a.p.slice(0,2).join(' ')+'L'+a.p.slice(2).join(' '));
  }
  for(const [w,list] of chunks){
   const svgPath=document.createElementNS(svgNS,'path');
   svgPath.setAttribute('d',list.join(''));svgPath.setAttribute('fill','none');svgPath.setAttribute('stroke','#594776');
   svgPath.setAttribute('stroke-width',String(w+2));svgPath.setAttribute('stroke-linejoin','round');svg.append(svgPath);
  }
  thumbnail=svg;
  }
  const name=document.createElement('span');name.textContent=def.name;
  const tag=document.createElement('small');tag.textContent=def.cat;
  b.append(thumbnail,name,tag);b.onclick=()=>chooseTemplate(def.key);return b;
 }
 function chooseTemplate(key){
  selected=key;
  for(const b of dialog.querySelectorAll('[data-template]'))b.setAttribute('aria-pressed',String(b.dataset.template===key));
  el('template-selection').textContent=key?'Выбран: '+templates[key].name:'';
  el('start-guide').disabled=!key;el('start-color').disabled=!key;
 }
 function matchesLevel(entry,query){return entry.level===libraryLevel&&(!libraryCat||entry.cat===libraryCat)&&(!query||normalized(entry.name+' '+entry.cat+' '+(entry.keywords||'')).includes(query));}
 async function renderAtlas({load=true,focusKey=null}={}){
  const serial=++requestSerial;const level=libraryLevel;
  el('template-retry').hidden=true;
  const list=el('template-list'), count=el('template-count'), more=el('template-more');
  const any=Object.values(templates).filter(x=>x.level===level).length;
  if(load&&level!=='songs'&&any<30){count.textContent='Загружаем шаблоны…';if(!libraryDirty){list.replaceChildren();chooseTemplate(null);}more.hidden=true;
   try{await loadLevel(level);}catch{
    if(serial!==requestSerial)return;
    count.textContent='Коллекция временно не загрузилась.';el('template-retry').hidden=false;
   }
  }
  if(serial!==requestSerial)return;
  const query=normalized(el('template-search').value);
  let entries=Object.values(templates).filter(x=>matchesLevel(x,query));
  const order=templateOrder[level];entries.sort((a,b)=>{
   const ia=order.indexOf(a.key),ib=order.indexOf(b.key);
   if(ia!==-1||ib!==-1)return (ia===-1?100:ia)-(ib===-1?100:ib);
   return 0;
  });
  const visible=entries.slice(0,limit);
  list.replaceChildren(...visible.map(templateCard));
  more.hidden=limit>=entries.length;
  if(!more.hidden)more.textContent='Ещё '+Math.min(6,entries.length-limit)+' шаблонов';
  if(el('template-retry').hidden)count.textContent=entries.length
   ? 'Показано '+visible.length+' из '+entries.length
   : 'Ничего не найдено. Попробуй другое слово или уровень.';
  chooseTemplate(visible.some(x=>x.key===selected)?selected:visible[0]?.key??null);
  if(focusKey)list.querySelector('[data-template="'+focusKey+'"]')?.focus({preventScroll:true});
  libraryDirty=true;
 }
 for(const button of dialog.querySelectorAll('[data-atlas-level]'))button.onclick=()=>{
  libraryLevel=button.dataset.atlasLevel;libraryCat='';limit=6;libraryDirty=false;el('template-search').value='';
  for(const x of dialog.querySelectorAll('[data-atlas-level]'))x.setAttribute('aria-pressed',String(x===button));
  el('template-cat').selectedIndex=0;
  el('template-cat').hidden=libraryLevel!=='easy';
  void renderAtlas();
 };
 el('template-search').addEventListener('input',()=>{limit=6;void renderAtlas();});
 el('template-search').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();}});
 el('template-cat').addEventListener('change',()=>{libraryCat=el('template-cat').value;limit=6;void renderAtlas();});
 el('template-more').onclick=()=>{
  const keys=[...el('template-list').querySelectorAll('[data-template]')].map(b=>b.dataset.template);
  limit+=6;
  void renderAtlas({load:false,focusKey:keys.at(-1)});
 };
 el('template-retry').onclick=()=>void renderAtlas();
 el('library').addEventListener('toggle',()=>{if(el('library').open)void renderAtlas();});
 // Preserve a selected tutorial through a reload without putting its support lines in the artwork.
 function ensureLesson(value){
  if(!value||templates[value.key])return;
  const level=value.level;
  if(Object.hasOwn(levels,level))void loadLevel(level).then(()=>{
   if(dialog.open&&lesson?.key===value.key)showGuide(value);
  }).catch(()=>{});
 }
 function showGuide(value){
  lesson=value;
  el('tool-hint').textContent=toolHints[tool]+(tool==='fill'&&lesson?' Бледная подсказка не держит заливку: сначала обведи контур.':'');
  const def=value&&templates[value.key];el('lesson').hidden=!def; el('guide-canvas').hidden=!def;
  dialog.classList.toggle('kr-art-has-lesson',Boolean(def));
  if(!def){draw(guideCtx,[]);if(value)ensureLesson(value);return;}
  const step=Math.max(0,Math.min(2,value.step));
  el('lesson-text').textContent='Шаг '+(step+1)+' из 3. '+def.lesson[step];
  el('lesson-next').textContent=step===2?'Убрать подсказку':'Дальше';
  if(def.plate){
   draw(guideCtx,[]);
   if(art.inkReady(def.paths)){draw(guideCtx,def.paths);return;}
   art.prepare(def.paths).then(()=>{if(dialog.open&&lesson?.key===value.key&&lesson?.step===value.step)draw(guideCtx,def.paths);})
     .catch(()=>{if(dialog.open&&lesson?.key===value.key)status('Набросок не загрузился. Открой шаблон ещё раз.');});
   return;
  }
  const cutoff=def.name==='Глаз аниме'?3:2;
  const guide=def.stages ? (step===0 ? def.stages.filter(m=>m.s===+(def.level==='easy')) : step===1 ? def.stages.filter(m=>m.s<2).concat(def.stages.filter(m=>m.s===2).slice(0,Math.ceil(def.stages.length*.28))) : def.paths) : step===0 ? def.guide.concat(def.paths.slice(0,cutoff)) : step===1 ? def.paths : def.paths.map(m=>({...m,w:Math.max(2,m.w-3)}));
  draw(guideCtx,guide);
 }
 el('lesson-next').onclick=()=>{if(!lesson)return;showGuide(lesson.step===2?null:{...lesson,step:lesson.step+1});draftSoon();};
 el('lesson-close').onclick=()=>{showGuide(null);draftSoon();};
 el('start-guide').onclick=()=>{if(!templates[selected])return; showGuide({key:selected,level:templates[selected].level,step:0}); el('library').open=false;setTool('pen');el('brush').value='pencil';draftSoon();};
 el('start-color').onclick=async()=>{
  if(isBusy||preparing||!templates[selected])return;
  const def=templates[selected];
  if(def.plate&&base.concat(strokes).some(m=>m.b==='plate')){status('Одна иллюстрация по песне на лист. Отмени текущий контур или открой новый лист.');return;}
  // Do not silently layer a coloring outline over someone's artwork.
  if((base.length||strokes.length)&&!confirm('Добавить контур поверх текущего рисунка? Его можно отменить одним нажатием.'))return;
  const group=def.paths.map(m=>({...m,p:[...m.p]}));
  if(def.plate&&!art.inkReady(group)){
   const mine=readyToken;
   preparing=true;updateMode();status('Загружаю детальный контур…');
   try{await art.prepare(group);}
   catch{if(mine===readyToken){preparing=false;updateMode();status('Не удалось загрузить контур. Попробуй ещё раз.');}return;}
   if(mine!==readyToken||!dialog.open)return;
   preparing=false;updateMode();status('');
  }
  if(addGroup(group)){showGuide(null);el('library').open=false;setTool('fill');}
 };
 form.addEventListener('input',draftSoon);
 el('new').onclick=()=>editor();
 el('remix').onclick=()=>{if(book?.open)editor(book);};
 el('prev').onclick=()=>{if(index>0){index--;changePage();}};
 el('next').onclick=()=>{if(index<list.length){index++;changePage();}};
 el('book').addEventListener('keydown',e=>{ if(e.key==='ArrowLeft'&&index>0){e.preventDefault();index--;changePage();}if(e.key==='ArrowRight'&&index<list.length){e.preventDefault();index++;changePage();} });
 function saveDraft(){const d=collect();if(d.title||d.author||d.strokes.length||lesson)$local.set(DRAFT,{...d,history,lesson});else $local.remove(DRAFT);}
 function exit(){if(isBusy)return;if(!parent&&!base.length)saveDraft();readyToken++;preparing=false;inkError=false;dialog.close();}
 el('close').onclick=exit;
 dialog.addEventListener('cancel',e=>{e.preventDefault();if(el('library').open){el('library').open=false;el('library').querySelector('summary').focus();}else if(dialog.classList.contains('kr-art-max'))toggleFocus(false,true);else exit();});
 dialog.addEventListener('close',()=>focusFrom?.focus({preventScroll:true}));
 el('download').onclick=()=>{
  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H+90;
  const c=canvas.getContext('2d');c.fillStyle='#f8eedf';c.fillRect(0,0,W,H+90);
  c.drawImage(pointers,0,0);c.fillStyle='#261e38';c.font='bold 28px sans-serif';c.fillText(compact(el('idea').value)||'Тетрадь фантазий',28,H+37,W-56);
  c.font='18px sans-serif';c.fillText((compact(el('author').value)||'Аноним')+' · Код Райдо',28,H+66,W-56);
  canvas.toBlob(png=>{if(!png) return;const a=document.createElement('a');a.href=URL.createObjectURL(png);a.download='Kod-Raido-Тетрадь-фантазий.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);},'image/png');
 };
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(isBusy||!loaded||preparing||inkError)return;
  const data=collect();
  if(!data.title&&!data.strokes.some(x=>x.c!==null)){status('Добавь идею или хотя бы один штрих.');return;}
  if(parent && !strokes.some(x=>x.c!==null)){status('Добавь свой штрих, чтобы сохранить дорисовку.');return;}
  if(data.kind!=='art'&&!data.title){status('Подпиши аниме, дунхуа или игру, чтобы мы нашли этот мир.');el('idea').focus();return;}
  if(/[\p{Cc}<>]/u.test(data.title+data.author)){status('Убери угловые скобки и управляющие знаки из подписи.');return;}
  if(!isShared){
   const pages=$local.get(LOCAL,[]);
   if(pages.length>=18){status('В браузере уже 18 листов. Скачай этот PNG или оставь в черновике.');return;}
   const page={...data,id:'local-'+(crypto.randomUUID?.()??Date.now())};
   if(!$local.set(LOCAL,[page,...pages])){status('В памяти браузера нет места. Скачай рисунок как PNG.');return;}
   if(!parent&&!base.length)$local.remove(DRAFT);clearTimeout(draftTimer);
   list=[page,...list];index=1;dialog.close();changePage();announce('Лист сохранён только в этом браузере.');return;
  }
  isBusy=true;updateMode();el('close').disabled=true;status('Публикуем лист…');
  try{
   if(!session){const fresh=await call();session=fresh.session;}
   // The server supplies the original, so the browser sends only added strokes for a shared parent.
   const proof=session;
   const {page}=await call('',{...data,strokes:parent?strokes:data.strokes,session:proof});session='';
   if(!parent&&!base.length)$local.remove(DRAFT);clearTimeout(draftTimer);
   list=[page,...list.filter(p=>p.id!==page.id)];index=1;dialog.close();changePage();announce('Лист опубликован в общей тетради.');
  }catch(err){
   session='';
   status(err.name==='TimeoutError'?'Сервер не ответил вовремя. Рисунок остался здесь.':err.message||'Не удалось опубликовать. Рисунок остался здесь.');
  }finally{isBusy=false;el('close').disabled=false;updateMode();}
 });
 const lazy=new IntersectionObserver(([x])=>{if(x.isIntersecting){lazy.disconnect();void load();}},{rootMargin:'320px'});
 lazy.observe(zone);
 changePage(false);
})();
