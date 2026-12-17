(() => {
 'use strict';
 const el = key => document.getElementById('kr-nb-' + key);
 const zone = document.getElementById('notebook');
 const dialog = el('editor'), form = el('form');
 if (!zone || !dialog || !form) return;
 const ctx = el('canvas').getContext('2d'), view = el('view').getContext('2d');
 if (!ctx || !view || typeof dialog.showModal !== 'function') return;
 const W=1024, H=660, PAINT_LIMIT=100, POINT_LIMIT=6200, DRAFT='kr-fantasy-draft-v1', LOCAL='kr-fantasy-local-v1';
 const labels = {art:'Рисунок',anime:'Аниме',donghua:'Дунхуа',game:'Игра'};
 const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
 const sample={id:'sample',title:'Нарисуй мир, где сбываются мечты',author:'Код Райдо',kind:'art',open:true};
 let list=[], index=0, book=null, session='', isShared=false, version=0, isBusy=false, loaded=false, draftTimer=0, focusFrom=null;
 let strokes=[], base=[], active=null, color='#25203d', tool='pen', parent=null;
 const $local = { get(k, fallback) {try{return JSON.parse(localStorage.getItem(k))??fallback;}catch{return fallback;}}, set(k,v) {try{localStorage.setItem(k,JSON.stringify(v));return true;}catch{return false;}}, remove(k){try{localStorage.removeItem(k);}catch{}} };
 const announce = msg => {el('notice').textContent=msg;};
 const status = msg => {el('status').textContent=msg;};
 const compact = str => str.trim().replace(/\s+/gu,' ');
 const onScreen=new IntersectionObserver(entries=>{for(const it of entries)it.target.classList.toggle('kr-nb-lit',it.isIntersecting&&!motion.matches);});
 onScreen.observe(zone);
 const hero=document.getElementById('home'); if(hero)onScreen.observe(hero);
 const draw = (context, records) => {
  context.clearRect(0,0,W,H);
  for(const item of records) {
   const {c,w,p}=item;
   if (!p?.length) continue;
   context.globalCompositeOperation=c===null?'destination-out':'source-over';
   context.lineWidth=w; context.lineCap='round'; context.lineJoin='round'; context.strokeStyle=c??'#000';context.fillStyle=c??'#000';
   context.beginPath();
   if(p.length===2){context.arc(p[0],p[1],w/2,0,Math.PI*2);context.fill();continue;}
   context.moveTo(p[0],p[1]);
   for(let i=2;i<p.length;i+=2) context.lineTo(p[i],p[i+1]);
   context.stroke();
  }
  context.globalCompositeOperation='source-over';
 };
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
  const show=p=>{if(turn!==version||!p)return;book=p;draw(view,p.strokes);el('remix').hidden=!p.open;};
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
  el('publish').disabled=!loaded||isBusy;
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
  active=null; tool='pen'; setColor('#25203d');
  for(const b of dialog.querySelectorAll('[data-nb-tool]')) b.setAttribute('aria-pressed',String(b.dataset.nbTool==='pen'));
  el('editor-title').textContent=p?'Дорисовываем лист':draft?'Твой черновик':'Чистый лист';
  el('kind').value=p?.kind??draft?.kind??'art';el('idea').value=p?.title??draft?.title??'';el('author').value=draft?.author??'';el('open').checked=Boolean(draft?.open);
  updateMode();status(p?'Оригинал не изменится. Сохранится отдельная версия.':'');
  redraw();dialog.showModal();el('editor-title').focus();
 }
 function draftSoon() {
  if(parent||base.length) return;
  clearTimeout(draftTimer);
  draftTimer=setTimeout(()=>{if(!dialog.open)return;const d=collect();if(d.strokes.length||d.title||d.author)$local.set(DRAFT,d);else $local.remove(DRAFT);},240);
 }
 const collect=()=>({title:compact(el('idea').value),author:compact(el('author').value),kind:el('kind').value,open:el('open').checked,parent,strokes:base.concat(strokes)});
 function redraw(){draw(ctx,base.concat(strokes));el('undo').disabled=!strokes.length;el('clear').disabled=!strokes.length;}
 const pointers = el('canvas');
 function at(ev){ const box=pointers.getBoundingClientRect();return [Math.max(0,Math.min(W,Math.round((ev.clientX-box.left)*W/box.width))),Math.max(0,Math.min(H,Math.round((ev.clientY-box.top)*H/box.height)))];}
 function countPoints(){return base.concat(strokes).reduce((s,a)=>s+a.p.length/2,0);}
 pointers.addEventListener('pointerdown',ev=>{
  if(isBusy||active||ev.button!==0) return;
  if(strokes.length+base.length>=PAINT_LIMIT||countPoints()>=POINT_LIMIT){status('На этом листе больше нет места для штрихов. Можно скачать его и начать новый.');return;}
  ev.preventDefault(); pointers.setPointerCapture(ev.pointerId);
  const p=at(ev);const mark={c:tool==='eraser'?null:color,w:Number(el('size').value),p}; strokes.push(mark);
  active={id:ev.pointerId,mark,total:countPoints()};redraw();
 });
 pointers.addEventListener('pointermove',ev=>{
  if(active?.id!==ev.pointerId)return;ev.preventDefault();
  const moves=ev.getCoalescedEvents?.()||[];
  const p=active.mark.p;for(const e of (moves.length?moves:[ev])) {
   if(active.total>=POINT_LIMIT)break;
   const [x,y]=at(e);if(Math.hypot(x-p.at(-2),y-p.at(-1))<2.1)continue;
   p.push(x,y);active.total++;
  }
  redraw();
 });
 function finish(ev){if(active?.id!==ev.pointerId)return;active=null;draftSoon();}
 for(const event of ['pointerup','pointercancel','lostpointercapture'])pointers.addEventListener(event,finish);
 function setColor(c){
  color=c;el('color').value=c;
  for(const b of dialog.querySelectorAll('[data-nb-color]')) b.setAttribute('aria-pressed',String(b.dataset.nbColor===c));
 }
 const setTool=next=>{tool=next;for(const b of dialog.querySelectorAll('[data-nb-tool]'))b.setAttribute('aria-pressed',String(b.dataset.nbTool===next));};
 for(const b of dialog.querySelectorAll('[data-nb-tool]'))b.addEventListener('click',()=>setTool(b.dataset.nbTool));
 for(const b of dialog.querySelectorAll('[data-nb-color]'))b.addEventListener('click',()=>{setColor(b.dataset.nbColor);setTool('pen');});
 el('color').addEventListener('input',e=>{setColor(e.target.value);setTool('pen');});
 el('undo').onclick=()=>{if(!isBusy){strokes.pop();redraw();draftSoon();}};
 el('clear').onclick=()=>{if(!isBusy&&confirm('Убрать все твои штрихи с этого листа?')){strokes=[];redraw();draftSoon();}};
 form.addEventListener('input',draftSoon);
 el('new').onclick=()=>editor();
 el('remix').onclick=()=>{if(book?.open)editor(book);};
 el('prev').onclick=()=>{if(index>0){index--;changePage();}};
 el('next').onclick=()=>{if(index<list.length){index++;changePage();}};
 el('book').addEventListener('keydown',e=>{ if(e.key==='ArrowLeft'&&index>0){e.preventDefault();index--;changePage();}if(e.key==='ArrowRight'&&index<list.length){e.preventDefault();index++;changePage();} });
 function exit(){if(isBusy)return;if(!parent&&!base.length){ const d=collect(); if(d.title||d.author||d.strokes.length)$local.set(DRAFT,d); }dialog.close();}
 el('close').onclick=exit;
 dialog.addEventListener('cancel',e=>{e.preventDefault();exit();});
 dialog.addEventListener('close',()=>focusFrom?.focus({preventScroll:true}));
 el('download').onclick=()=>{
  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H+90;
  const c=canvas.getContext('2d');c.fillStyle='#f8eedf';c.fillRect(0,0,W,H+90);
  c.drawImage(pointers,0,0);c.fillStyle='#261e38';c.font='bold 28px sans-serif';c.fillText(compact(el('idea').value)||'Тетрадь фантазий',28,H+37,W-56);
  c.font='18px sans-serif';c.fillText((compact(el('author').value)||'Аноним')+' · Код Райдо',28,H+66,W-56);
  canvas.toBlob(png=>{if(!png) return;const a=document.createElement('a');a.href=URL.createObjectURL(png);a.download='Kod-Raido-Тетрадь-фантазий.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);},'image/png');
 };
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(isBusy||!loaded)return;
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
