(() => {
 'use strict';
 const W=1024,H=660;
 const INK='#523d70';
 const path=(p,w=5)=>({c:INK,w,p,b:'shape'});
 const ring=(x,y,rx,ry)=>Array.from({length:65},(_,i)=>[Math.round(x+rx*Math.cos(i*Math.PI/32)),Math.round(y+ry*Math.sin(i*Math.PI/32))]).flat();
 const configs={
  cat:{name:'Котёнок',tag:'Лёгкий',lesson:['Обведи голову и ушки.','Добавь глаза, нос и усы.','Раскрась мордочку и фон.'],paths:[
   path([280,357,260,307,252,239,254,157,269,133,295,142,370,210,424,193,481,184,545,184,610,194,658,210,732,144,758,136,771,158,773,239,768,305,747,357,747,407,729,449,696,479,647,502,577,516,504,522,436,516,370,503,317,481,284,447,273,403,280,357],10),
   path([283,179,341,230,288,271,283,179],7),path([745,179,687,230,741,271,745,179],7),
   path(ring(411,359,43,59),8),path(ring(612,359,43,59),8),
   path(ring(414,358,16,30),6),path(ring(611,358,16,30),6),
   path([480,402,497,394,528,394,543,402,532,422,512,434,492,422,480,402],7),
   path([455,450,473,463,488,464,503,452,512,434,520,452,535,464,550,463,568,450],6),
   path([347,402,313,391,230,391,200,396],6),path([340,427,293,432,218,454],6),
   path([676,402,710,391,794,391,824,396],6),path([683,427,732,432,805,454],6)
  ],guide:[path(ring(512,362,239,161),2),path([512,175,512,535],2),path([264,359,762,359],2)]},
  house:{name:'Дом у меча',tag:'Лёгкий',lesson:['Начни с крыши и стен.','Добавь дверь, окно и меч у входа.','Раскрась дом: тёплое окно, холодный снег.'],paths:[
   path([256,294,496,120,788,294,256,294],9),
   path([303,294,738,294,738,521,303,521,303,294],9),
   path([470,521,470,373,570,373,570,521,470,521],7),
   path([339,342,424,342,424,425,339,425,339,342],7),
   path([381,342,381,425],5),path([339,384,424,384],5),
   path([616,342,700,342,700,425,616,425,616,342],7),
   path([658,342,658,425],5),path([616,384,700,384],5),
   path([650,213,650,126,687,126,687,234],8),
   path([778,511,822,374,835,361,838,381,796,516,778,511],7),
   path([812,366,848,378],7),path([829,371,843,329],7),
   path([167,528,213,517,260,521,303,521,425,521,738,521,798,515,857,521,907,511],6),
   path([111,367,133,367,133,344,133,367,156,367,133,367,133,391],5)
  ],guide:[path([231,294,806,294],2),path([496,102,496,528],2),path([289,522,752,522],2)]},
  eye:{name:'Глаз аниме',tag:'Средний',lesson:['Наметь верхнее и нижнее веко.','Обведи радужку и оставь блики светлыми.','Добавь цвет радужки и тень под ресницами.'],paths:[
   path([212,346,258,299,299,263,350,236,419,214,476,204,528,202,588,210,649,228,701,256,739,287,771,326,790,346,755,375,708,400,651,425,587,441,523,449,460,449,399,440,341,421,288,392,248,367,212,346],10),
   path([219,329,197,300,224,310,202,264,238,286,225,249],9),
   path([778,332,810,293,789,301,819,255],9),
   path([401,222,381,260,375,307,378,358,395,400,422,427,463,441,513,445,560,436,602,413,629,382,645,337,646,287,633,245,619,224],9),
   path(ring(511,330,56,89),7),path(ring(476,281,29,25),7),path(ring(559,373,18,16),6),
   path([266,203,314,178,370,158,426,151,477,155,506,167,469,165,411,173,358,189,310,201,266,203],7)
  ],guide:[path([190,346,825,346],2),path([512,168,512,466],2),path(ring(511,330,142,122),2)]}
 };
 const plates=Object.freeze({
  'liam-bridge':{name:'Лиам, держись',cat:'Патриотизм Мориарти',keywords:'Лондон Тауэрский мост Шерлок Уильям спасение',lesson:['Разложи сцену: каменный парапет, силуэты двух героев и мост вдали.','Обведи соединённые руки и выражения лиц. Линии на мосту делай тоньше, чем рядом с героями.','Дай одежде два разных тона. Оставь свет на руках и туман над Темзой.']},
  'sword-home':{name:'Меч у дверей',cat:'Мастера меча онлайн',keywords:'SAO Кирито Асуна дом 22 этаж зима снег меч',lesson:['Наметь проём и плоскость стены, затем силуэты у порога.','Обведи лица и складки одежды. Сохрани меч у правого косяка, а перила уведи в глубину.','Попробуй тёплое окно и более холодные снег и ельник.']},
  'shadow-king':{name:'Король теней',cat:'Поднятие уровня в одиночку',keywords:'Solo Leveling Сон Джину тени доспехи руины трон',lesson:['Наметь ступени и одного героя перед дальними латниками.','Уточни открытую ладонь, складки плаща и кромки ближних колонн.','Оставь прохладный свет на камне. Самые тёмные участки дай переднему и дальнему планам выборочно.']},
  'snow-melts':{name:'Когда растает снег',cat:'Корзинка фруктов',keywords:'Fruits Basket Кё Тору кот весна мост ручей',lesson:['Наметь два профиля, дугу перил и поток воды под мостиком.','Свяжи взгляды и жест рук. Добавь ветку над героями и полосы на коте.','Оставь снег светлым, а на воде повтори цвета одежды и неба.']},
  "naruto-valley":{"name":"Ты не один","cat":"Наруто","keywords":"Naruto Саске Наруто Долина Завершения водопад шиноби дружба","lesson":["Наметь линию камня, две спины и дальние статуи.","Уточни два профиля, плечи и складки одежды. Сохрани паузу между героями.","Отдели передний план от водопада: камень темнее, вода и туман светлее."]},
  "shadow-rise":{"name":"Восхождение в тени","cat":"Восхождение в тени","keywords":"Eminence in Shadow Сид Кагэно Тень Беатрикс луна арка двор","lesson":["Построй арку и разметь два силуэта под ней.","Уточни капюшон, волосы, руки и клинок. Не забивай контур мелкими штрихами.","Оставь свет возле луны и выдели оттенком одежду каждого героя."]},
  "butler-contract":{"name":"Тёмный дворецкий","cat":"Тёмный дворецкий","keywords":"Black Butler Себастьян Сиэль Лондон контракт свеча готика","lesson":["Разметь стол, окно и два силуэта по сторонам договора.","Уточни жест рук, перчатки и воротник. Сохрани печать на договоре читаемой.","Сделай пятно у свечи тёплым, а окно и стены оставь прохладными."]},
  "last-light":{"name":"Последний сын света","cat":"Трон, отмеченный богом","keywords":"Эликс Элукс Elix Лун Хаочэнь Наследие легенд Сердце Вечности башня","lesson":["Наметь арку башни, головы героев и реликвию между ними.","Уточни раскрытые ладони, грани сердца и узор доспехов.","Оставь белыми блики на реликвии и подсвети лица рядом с ней."]},
  "saint-stand":{"name":"Противостояние святого","cat":"Противостояние святого","keywords":"Renegade Immortal Ван Линь Ли Му Вань Ли Мувань храм горы защита дунхуа","lesson":["Наметь ступени, крыши вдалеке и два силуэта в центре.","Обведи соединённые руки, складки ханфу и дугу защиты.","Раздели цветом холодный горный воздух и более тёплый передний план."]},
  "franxx-memory":{"name":"Любимый во Франксе","cat":"Любимый во Франксе","keywords":"Darling in the Franxx Зеро Ту Zero Two Хиро мех теплица цветы","lesson":["Разведи силуэт меха и героев на разные планы.","Уточни лица, рожки и линии костюмов. Цветы можно рисовать крупными пятнами.","Оставь просвет в куполе и выбери один яркий акцент для героев."]}
 });
 const plateURL=(key,thumb=false)=>Object.hasOwn(plates,key)?'/assets/fantasy-cinema/'+key+(thumb?'-card':'')+'.webp':null;
 const plateCache=new Map(), platePending=new Map();
 function loadPlate(key){
  const url=plateURL(key);
  if(!url)return Promise.reject(Error('Неизвестный контур.'));
  if(plateCache.has(key))return Promise.resolve(plateCache.get(key));
  if(platePending.has(key))return platePending.get(key);
  const img=new Image();
  const promise=new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('Контур не загрузился вовремя.')),8500);
   img.onload=()=>{clearTimeout(timer);if(img.naturalWidth!==1024||img.naturalHeight!==660){reject(Error('Некорректный размер контура.'));return;}plateCache.set(key,img);resolve(img);};
   img.onerror=()=>{clearTimeout(timer);reject(Error('Не удалось загрузить контур.'));};
   img.src=url;
  }).finally(()=>platePending.delete(key));
  platePending.set(key,promise);
  return promise;
 }
 const inkReady=records=>records.every(m=>m.b!=='plate'||plateCache.has(m.a));
 const prepare=records=>Promise.all(records.filter(m=>m.b==='plate').map(m=>loadPlate(m.a)));
 const filledColor=(arr,offset,color,t)=>Math.abs(arr[offset]-color[0])<=t&&Math.abs(arr[offset+1]-color[1])<=t&&Math.abs(arr[offset+2]-color[2])<=t&&Math.abs(arr[offset+3]-color[3])<=t;
 // Reuse temporary buffers: multiple coloring regions should not allocate hundreds of MB.
 const queued=new Uint8Array(W*H), pending=new Uint32Array(W*H);
 // Deterministic bounded flood fill on the shared drawing bitmap. Each pixel is queued at most once.
 function paintBucket(ctx,color,x,y){
  if(x>=W||y>=H||x<0||y<0)return;
  const image=ctx.getImageData(0,0,W,H), a=image.data, first=y*W+x;
  const src=a.slice(first*4,first*4+4), dest=[parseInt(color.slice(1,3),16),parseInt(color.slice(3,5),16),parseInt(color.slice(5,7),16),255];
  if(filledColor(src,0,dest,0))return;
  queued.fill(0);
  let length=0;
  const add=idx=>{
   if(queued[idx])return;
   queued[idx]=1;
   const o=idx*4;
   if(!(src[3]<=24 ? a[o+3]<=26 : filledColor(a,o,src,26)))return;
   pending[length++]=idx;
  };
  add(first);
  for(let i=0;i<length;i++){
   const k=pending[i], o=k*4;
   a[o]=dest[0];a[o+1]=dest[1];a[o+2]=dest[2];a[o+3]=255;
   if(k%W) add(k-1); if(k%W<W-1) add(k+1);
   if(k>=W)add(k-W); if(k<(H-1)*W)add(k+W);
  }
  ctx.putImageData(image,0,0);
 }
 function mark(ctx,item){
  const {c,w,p,b,o}=item;
  if(b==='plate'){
   const picture=plateCache.get(item.a);if(picture)ctx.drawImage(picture,0,0,W,H);
   return;
  }
  if(!p?.length)return;
  if(b==='fill'){if(typeof c==='string')paintBucket(ctx,c,p[0],p[1]);return;}
  ctx.save();
  ctx.globalCompositeOperation=c===null?'destination-out':'source-over';
  ctx.lineWidth=b==='pencil'?Math.max(1,w*.38):b==='marker'?Math.min(40,w*1.35):w;
  ctx.lineCap=b==='flat'?'square':'round';ctx.lineJoin=b==='flat'?'bevel':'round';
  ctx.globalAlpha=(b==='marker'?.38:b==='pencil'?.73:1)*((o??100)/100);
  ctx.strokeStyle=ctx.fillStyle=c??'#000';
  ctx.beginPath();
  if(p.length===2){
   if(b==='flat')ctx.fillRect(p[0]-ctx.lineWidth/2,p[1]-ctx.lineWidth/2,ctx.lineWidth,ctx.lineWidth);
   else{ctx.arc(p[0],p[1],ctx.lineWidth/2,0,2*Math.PI);ctx.fill();}
  } else {
   ctx.moveTo(p[0],p[1]);
   if((b==='soft'||b==='pencil')&&p.length>=6){
    for(let i=2;i<p.length-2;i+=2)ctx.quadraticCurveTo(p[i],p[i+1],(p[i]+p[i+2])/2,(p[i+1]+p[i+3])/2);
    ctx.lineTo(p.at(-2),p.at(-1));
   }else for(let i=2;i<p.length;i+=2)ctx.lineTo(p[i],p[i+1]);
   ctx.stroke();
  }
  ctx.restore();
 }
 function draw(ctx,records){
  ctx.clearRect(0,0,W,H);for(const r of records)mark(ctx,r);
 }
 function shape(kind,[x0,y0],[x1,y1]){
  const x=Math.min(x0,x1),y=Math.min(y0,y1),w=Math.abs(x1-x0),h=Math.abs(y1-y0);
  if(kind==='line')return [x0,y0,x1,y1];
  if(w<2||h<2)return [x0,y0];
  if(kind==='rect')return [x,y,x+w,y,x+w,y+h,x,y+h,x,y];
  if(kind==='oval')return ring(x+w/2,y+h/2,w/2,h/2);
  if(kind==='star')return Array.from({length:11},(_,i)=>{
   const a=i*Math.PI/5-Math.PI/2,r=i%2?.43:1;
   return [Math.round(x+w/2+w/2*r*Math.cos(a)),Math.round(y+h/2+h/2*r*Math.sin(a))];
  }).flat();
  if(kind==='heart')return Array.from({length:65},(_,i)=>{
   const t=i*Math.PI/32, a=16*Math.sin(t)**3,b=13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t);
   return [Math.round(x+(a+16)*w/32),Math.round(y+(12-b)*h/30)];
  }).flat();
  return [x0,y0,x1,y1];
 }
 window.KRFantasyArt=Object.freeze({W,H,draw,mark,shape,configs,plates,plateURL,loadPlate,inkReady,prepare});
})();
