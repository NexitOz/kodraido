import {createHmac,randomUUID,timingSafeEqual} from 'node:crypto';
const kinds=new Set(['art','anime','game','donghua']);
const brushes=new Set(['soft','pencil','flat','marker','shape','fill']);
const plates=new Set(['liam-bridge','sword-home','shadow-king','snow-melts','naruto-valley','shadow-rise','butler-contract','last-light','saint-stand','franxx-memory']);
const validId=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const DAY=86400000;
export const LIMITS={points:16000,marks:360,pages:120,perDay:4,perVisitor:4,perSecond:6,body:220000};
class Refusal extends Error {constructor(status,message){super(message);this.status=status;}}
const stop=(status,message)=>{throw new Refusal(status,message);};
const hide=()=>new Set((process.env.FANTASY_HIDE_PAGES||'').split(',').map(s=>s.trim()).filter(x=>validId.test(x)));
const hash=(secret,v)=>createHmac('sha256',secret).update(v).digest('hex');
const authPart=(secret,msg)=>hash(secret,'session '+msg);
const encode=(value)=>Buffer.from(JSON.stringify(value)).toString('base64url');
function protectText(x,limit){
 if(typeof x!=='string'||x.length>limit||/[\p{Cc}<>]/u.test(x))stop(400,'Проверь длину и знаки в подписи.');
 // Avoid confusing bidirectional controls and invisible text; keep common joiners for emoji.
 const cleaned=x.replace(/[\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/gu,'').trim().replace(/\s+/gu,' ');
 if(/https?:|www\.|\b[\w.%+-]+@[\w.-]+\.[a-z]{2,}\b|\+?\d[\s().-]*(?:\d[\s().-]*){9,14}/iu.test(cleaned))stop(400,'Оставь только название и ник, без ссылок и контактов.');
 return cleaned;
}
function validateMarks(marks){
 if(!Array.isArray(marks)||marks.length>LIMITS.marks)stop(400,'На листе слишком много штрихов.');
 let total=0,fills=0,basePlates=0;
 return marks.map(mark=>{
  if(!mark||typeof mark!=='object'||Array.isArray(mark))stop(400,'Некорректный штрих.');
  const {c,w,p,b,o,a}=mark;
  if((c!==null&&(typeof c!=='string'||!/^#[0-9a-f]{6}$/i.test(c)))||!Number.isInteger(w)||w<2||w>40||!Array.isArray(p)||p.length<2||p.length%2)stop(400,'Некорректный штрих.');
  if(b==='plate'){
   if(++basePlates>1||!plates.has(a)||c!=='#2b2235'||w!==2||p.length!==2||p[0]!==0||p[1]!==0||o!==undefined)stop(400,'Недопустимый контур песни.');
   return {b,a,c,w,p};
  }
  if(a!==undefined)stop(400,'Неизвестный контур.');
  if(o!==undefined&&(!Number.isInteger(o)||o<20||o>100||c===null||b==='fill'))stop(400,'Некорректная прозрачность кисти.');
  if(b!==undefined && (!brushes.has(b)||c===null))stop(400,'Неизвестный тип кисти.');
  if(b==='fill'&&(p.length!==2||p[0]>=1024||p[1]>=660||++fills>32))stop(400,'Некорректная заливка.');
  total+=p.length/2;
  if(total>LIMITS.points||p.some((n,i)=>!Number.isInteger(n)||n<0||n>(i%2?660:1024)))stop(400,'Штрихи не помещаются на листе.');
  return {...{c,w,p},...(b===undefined?{}:{b}),...(o===undefined?{}:{o})};
 });
}
const publicRow=({id,title,author,kind,open,parent,time})=>({id,title,author,kind,open,parent,time});
const publicPage=p=>({...publicRow(p),strokes:p.strokes});
function readSession(token,secret,viewer,now){
 if(typeof token!=='string'||!/^[-\w]{12,300}\.[0-9a-f]{64}$/.test(token))stop(403,'Обнови тетрадь перед публикацией.');
 const [part,sig]=token.split('.');
 if(!timingSafeEqual(Buffer.from(sig),Buffer.from(authPart(secret,part))))stop(403,'Обнови тетрадь перед публикацией.');
 let v;try{v=JSON.parse(Buffer.from(part,'base64url').toString('utf8'));}catch{stop(403,'Обнови тетрадь перед публикацией.');}
 if(!v||!validId.test(v.id)||v.viewer!==viewer||!Number.isInteger(v.start)||now-v.start>24*60*60*1000||now-v.start<1000)stop(403,'Обнови тетрадь перед публикацией.');
 return v;
}
const uniqueOnly = p=>typeof p==='string'&&validId.test(p);
export function createFantasyApi(store,secret,{clock=Date.now}={}){
 async function request({method,query={},body,visitor}){
  try{
   if(!secret||secret.length<28||!store)stop(503,'Общая тетрадь пока недоступна.');
   const now=clock(), day=Math.floor(now/DAY), viewer=hash(secret,'visitor '+day+' '+visitor).slice(0,24), blocked=hide();
   if(method==='GET'&&query.id!==undefined){
    if(!uniqueOnly(query.id)||blocked.has(query.id)) stop(404,'Лист не найден.');
    const {pages}=await store.index(false);
    const record=pages.find(p=>p.id===query.id);
    if(!record||blocked.has(record.parent))stop(404,'Лист не найден.');
    const drawing=await store.read(query.id);
    if(!drawing)stop(404,'Лист не найден.');
    return {code:200,body:{page:publicPage({...record,strokes:drawing})}};
   }
   if(method==='GET'){
    const {pages}=await store.index(false);
    const raw=encode({viewer,id:randomUUID(),start:now});
    return {code:200,body:{session:raw+'.'+authPart(secret,raw),pages:pages.filter(p=>!blocked.has(p.id)&&!blocked.has(p.parent)).map(publicRow)}};
   }
   if(method!=='POST')stop(405,'Метод не поддерживается.');
   if(!body||typeof body!=='object'||Array.isArray(body)||Buffer.byteLength(JSON.stringify(body))>LIMITS.body)stop(413,'На листе слишком много данных.');
   const ticket=readSession(body.session,secret,viewer,now);
   const title=protectText(body.title,96), author=protectText(body.author,28);
   const {kind,open,parent}=body;
   if(!kinds.has(kind)||typeof open!=='boolean'||(parent!==null&&!uniqueOnly(parent)))stop(400,'Выбери тип листа.');
   const added=validateMarks(body.strokes);
   if(!title&&(kind!=='art'||!added.some(p=>p.c!==null)))stop(400,'Добавь название или нарисуй что-нибудь.');
   if(parent&&!added.some(p=>p.c!==null))stop(400,'Добавь хотя бы один новый штрих.');
   const {pages,etag}=await store.index(true);
   const own=pages.find(p=>p.id===ticket.id);
   if(own)return {code:200,body:{page:publicPage({...own,strokes:await store.read(own.id)})}};
   if(pages.length>=LIMITS.pages)stop(429,'Тетрадь заполнена. Скачай рисунок как PNG.');
   if(pages.filter(p=>p.time>=day*DAY).length>=LIMITS.perDay*3)stop(429,'На сегодня листы закончились. Рисунок можно скачать как PNG.');
   if(pages.filter(p=>p.viewer===viewer).length>=LIMITS.perVisitor)stop(429,'Сегодня от тебя уже есть четыре листа. Возвращайся завтра.');
   if(pages.some(p=>now-p.time<LIMITS.perSecond*1000))stop(429,'Только что добавили другой лист. Попробуй через несколько секунд.');
   let strokes=added;
   if(parent){
    const from=pages.find(p=>p.id===parent);
    if(!from||!from.open||blocked.has(from.id)||blocked.has(from.parent))stop(403,'Автор не разрешил дорисовывать этот лист.');
    const original=await store.read(parent);
    if(!original)stop(409,'Оригинал временно недоступен.');
    strokes=validateMarks(original.concat(added));
   }
   const record={id:ticket.id,title,author,kind,open,parent,time:now,viewer};
   try{await store.draw(record.id,strokes);}
   catch(e){
    if(!store.isConflict(e))throw e;
    const committed=(await store.index(true)).pages.find(row=>row.id===record.id);
    if(committed)return {code:200,body:{page:publicPage({...committed,strokes:await store.read(record.id)})}};
    stop(409,'Лист ещё сохраняется. Подожди немного и попробуй снова.');
   }
   try{await store.writeIndex([record,...pages],etag);}
   catch(e){
    // A competing request may have committed the same session already. Do not remove its data.
    const committed=(await store.index(true)).pages.find(row=>row.id===record.id);
    if(committed)return {code:200,body:{page:publicPage({...committed,strokes:await store.read(record.id)})}};
    if(store.isConflict(e)){await store.remove(record.id);stop(409,'Кто-то перелистнул тетрадь одновременно. Попробуй ещё раз.');}
    throw e;
   }
   return {code:201,body:{page:publicPage({...record,strokes})}};
  }catch(e){if(e instanceof Refusal)return {code:e.status,body:{message:e.message}};throw e;}
 }
 return request;
}
