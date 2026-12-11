'use strict';
const fs=require('node:fs'),path=require('node:path'),net=require('node:net'),readline=require('node:readline');
const {randomUUID,randomInt,timingSafeEqual}=require('node:crypto');
const LIMIT=200,AGE=90*24*60*60*1000,PUBLIC=path.join(__dirname,'public');
const indexTemplate=fs.readFileSync(path.join(PUBLIC,'index.html'),'utf8'),debugTemplate=fs.readFileSync(path.join(PUBLIC,'debug.html'),'utf8');
const fields=new Set(['fbclid','fbc','fbp','click_id','utm_source','utm_medium','utm_campaign','utm_content','utm_term']);
const escapeHtml=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const render=(t,v)=>t.replace(/\{\{([A-Z_]+)\}\}/g,(_,k)=>v[k]??'');
const paramsOf=req=>new URL(req.originalUrl,'http://localhost').searchParams;
const validFbc=v=>typeof v==='string'&&/^fb\.\d+\.\d{13}\..+$/s.test(v);
const validFbp=v=>typeof v==='string'&&/^fb\.\d+\.\d{13}\.\d{1,20}$/.test(v);
const fbcClick=v=>v.split('.').slice(3).join('.');
function parseCookies(header=''){
 const result=Object.create(null);
 for(const part of header.split(';')){const i=part.indexOf('=');if(i<0)continue;try{result[part.slice(0,i).trim()]=decodeURIComponent(part.slice(i+1).trim());}catch{}}
 return result;
}
function resolveIds(params,cookies,now=Date.now()){
 const fbclid=params.get('fbclid'), candidates=[params.get('fbc'),cookies._fbc].filter(validFbc);
 const fbc=fbclid?(candidates.find(v=>fbcClick(v)===fbclid)||'fb.1.'+now+'.'+fbclid):(candidates[0]||null);
 const fbp=[params.get('fbp'),cookies._fbp].find(validFbp)||'fb.1.'+now+'.'+randomInt(1000000000,10000000000);
 return {fbc,fbp};
}
const STUDY_HOSTS=new Set(['example.com','example.org','example.net']);
function validateDestination(raw,env={}){
 try{
  const url=new URL(raw);
  if(url.protocol!=='https:'||url.username||url.password)return null;
  if(url.hostname.endsWith('.bet.br'))return url;
  const allowed=new Set((env.TEST_ALLOWED_HOSTS||'').split(',').map(v=>v.trim().toLowerCase()));
  if(env.NODE_ENV==='test'&&!env.RAILWAY_ENVIRONMENT_ID&&STUDY_HOSTS.has(url.hostname)&&allowed.has(url.hostname)&&!url.port)return url;
  return null;
 }catch{return null;}
}
function anonymizeIp(raw=''){
 const ip=raw.replace(/^::ffff:/i,'').split('%')[0];
 if(net.isIPv4(ip))return ip.split('.').slice(0,3).concat('0').join('.');
 if(net.isIPv6(ip)){const normalized=new URL('http://['+ip+']/').hostname.slice(1,-1),[left,right]=normalized.split('::'),head=left?left.split(':'):[],tail=right?right.split(':'):[],full=right===undefined?head:[...head,...Array(8-head.length-tail.length).fill('0'),...tail];return full.slice(0,3).join(':')+'::';}
 return null;
}
function toObject(params){const obj=Object.create(null);for(const [k,v] of params){if(!Object.hasOwn(obj,k))obj[k]=v;else if(Array.isArray(obj[k]))obj[k].push(v);else obj[k]=[obj[k],v];}return obj;}
function destinationFor(destination,incoming,ids,clickId){
 const url=destination?new URL(destination.href):new URL('http://localhost/debug'),existing=new Set(url.searchParams.keys());
 for(const [k,v] of incoming)if(!existing.has(k)&&!['fbc','fbp','click_id'].includes(k))url.searchParams.append(k,v);
 if(ids.fbc)url.searchParams.set('fbc',ids.fbc);else url.searchParams.delete('fbc');
 url.searchParams.set('fbp',ids.fbp);url.searchParams.set('click_id',clickId);
 return destination?url.href:url.pathname+url.search;
}
function keyMatches(actual,expected){if(!actual||!expected)return false;const a=Buffer.from(actual),b=Buffer.from(expected);return a.length===b.length&&timingSafeEqual(a,b);}
async function createApp(options={}){
 const env=options.env||process.env,log=options.log||console,file=options.file||path.join(env.RAILWAY_VOLUME_MOUNT_PATH||__dirname,'clicks.jsonl'),clicks=[],destination=validateDestination(env.DESTINATION_URL,env);
 if(!destination)log.warn('[config] DESTINATION_URL ausente ou inválida; usando /debug.');
 if(!env.ADMIN_KEY)log.warn('[config] ADMIN_KEY ausente; administração desabilitada.');
 const remember=click=>{clicks.push(click);if(clicks.length>LIMIT)clicks.shift();};
 try{fs.mkdirSync(path.dirname(file),{recursive:true});if(fs.existsSync(file)){const reader=readline.createInterface({input:fs.createReadStream(file),crlfDelay:Infinity});for await(const line of reader){if(!line.trim())continue;try{const item=JSON.parse(line);if(item&&typeof item.click_id==='string')remember(item);}catch{}}}}catch(e){log.warn('[storage] Falha ao recuperar arquivo: '+(e.code||e.name));}
 const express=require('express'),app=express();app.disable('x-powered-by');
 if(env.RAILWAY_ENVIRONMENT_ID)app.set('trust proxy',1);
 app.use((req,res,next)=>{res.set({'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"});next();});
 app.get('/',(req,res)=>{const query=paramsOf(req).toString();res.type('html').send(render(indexTemplate,{BRAND_NAME:escapeHtml(env.BRAND_NAME||'Marca Teste'),GO_URL:escapeHtml('/go'+(query?'?'+query:'')),DESTINATION_TEXT:destination?'Você está indo para o site indicado pela marca.':'Você está indo para uma página de diagnóstico deste projeto de estudo.'}));});
 app.get('/public/tracking.js',(req,res)=>res.type('application/javascript').sendFile(path.join(PUBLIC,'tracking.js')));
 app.get('/go',(req,res)=>{
  const params=paramsOf(req),cookies=parseCookies(req.headers.cookie),ids=resolveIds(params,cookies),clickId=randomUUID(),cookieOptions={maxAge:AGE,sameSite:'lax',secure:req.secure,path:'/'};
  if(ids.fbc&&ids.fbc!==cookies._fbc)res.cookie('_fbc',ids.fbc,cookieOptions);
  if(ids.fbp!==cookies._fbp)res.cookie('_fbp',ids.fbp,cookieOptions);
  const entry={timestamp:new Date().toISOString(),ip:anonymizeIp(req.ip||req.socket.remoteAddress),user_agent:req.get('user-agent')||null,params:toObject(params),fbc:ids.fbc,fbp:ids.fbp,click_id:clickId};
  remember(entry);try{fs.appendFileSync(file,JSON.stringify(entry)+'\n',{encoding:'utf8',mode:0o600});}catch(e){log.error('[storage] Clique mantido em memória; falha ao gravar: '+(e.code||e.name));}
  if(!destination)log.warn('[redirect] Destino de estudo /debug utilizado.');
  res.redirect(302,destinationFor(destination,params,ids,clickId));
 });
 app.get('/debug',(req,res)=>{const rows=[...paramsOf(req)].map(([k,v])=>'<tr'+(fields.has(k)?' class="highlight"':'')+'><th scope="row">'+escapeHtml(k)+'</th><td>'+escapeHtml(v)+'</td></tr>').join('');res.type('html').send(render(debugTemplate,{ROWS:rows||'<tr><td colspan="2">Nenhum parâmetro recebido.</td></tr>'}));});
 app.get('/admin/clicks',(req,res)=>{if(!keyMatches(paramsOf(req).get('key'),env.ADMIN_KEY))return res.status(401).json({error:'Não autorizado'});res.json(clicks.slice().reverse());});
 app.get('/health',(req,res)=>res.json({ok:true}));return app;
}
if(require.main===module)createApp().then(app=>{const port=Number(process.env.PORT||3000);app.listen(port,'0.0.0.0',()=>console.log('[server] Escutando na porta '+port));}).catch(e=>{console.error('[server] Falha na inicialização:',e);process.exitCode=1;});
module.exports={createApp,resolveIds,validateDestination,destinationFor,anonymizeIp};
