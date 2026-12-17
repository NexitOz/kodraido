import {createFantasyApi,LIMITS} from '../lib/fantasy-core.mjs';
import {get,put,del,BlobPreconditionFailedError} from '@vercel/blob';

const manifest='fantasy/v1/index.json';
const drawing=id=>'fantasy/v1/pages/'+id+'.json';
const privateJSON={access:'private',contentType:'application/json',cacheControlMaxAge:60,addRandomSuffix:false};

const storage={
 async index(){const value=await get(manifest,{access:'private',useCache:false});
  return value?{etag:value.blob.etag,pages:await new Response(value.stream).json()}:{etag:null,pages:[]};},
 async read(id){const value=await get(drawing(id),{access:'private',useCache:false});return value?new Response(value.stream).json():null;},
 async draw(id,strokes){await put(drawing(id),JSON.stringify(strokes),privateJSON);},
 async writeIndex(pages,etag){await put(manifest,JSON.stringify(pages),etag?{...privateJSON,allowOverwrite:true,ifMatch:etag}:privateJSON);},
 async remove(id){try{await del(drawing(id));}catch{/* On a quota/network error the orphan remains private. */}},
 isConflict(e){return e instanceof BlobPreconditionFailedError||/already exists/i.test(e?.message||'');}
};
const trustedOrigins=new Set(['https://kodraido.vercel.app','https://kodraido.com','https://www.kodraido.com']);
if(process.env.VERCEL_ENV==='preview'&&process.env.VERCEL_URL)trustedOrigins.add('https://'+process.env.VERCEL_URL);
const reply=(res,code,body)=>res.status(code).json(body);
export default async function handler(req,res) {
 res.setHeader('Cache-Control','private, no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 const hasStorage=process.env.BLOB_READ_WRITE_TOKEN||process.env.BLOB_STORE_ID;
 const secret=process.env.FANTASY_SECRET;
 if(!hasStorage||!secret)return reply(res,503,{message:'Общее хранилище ещё не подключено.'});
 if(req.method==='POST'){
  if(!trustedOrigins.has(req.headers.origin)||req.headers['sec-fetch-site']==='cross-site')return reply(res,403,{message:'Публикуй лист прямо из тетради.'});
  if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))return reply(res,415,{message:'Неверный формат листа.'});
  if(Number(req.headers['content-length']||0)>LIMITS.body)return reply(res,413,{message:'Лист слишком большой.'});
 }
 try{
  const processBook=createFantasyApi(storage,secret);
  // Vercel replaces X-Vercel-Forwarded-For with the connecting client's address.
  const visitor=String(req.headers['x-vercel-forwarded-for']||req.headers['x-forwarded-for']||'shared').split(',')[0].trim();
  const result=await processBook({method:req.method,query:req.query??{},body:req.body,visitor});
  return reply(res,result.code,result.body);
 }catch(e){
  console.warn('fantasy storage unavailable',e?.name);
  return reply(res,503,{message:'Общая тетрадь временно недоступна. Рисунок можно скачать как PNG.'});
 }
}
