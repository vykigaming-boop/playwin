(()=>{
'use strict';
const button=document.getElementById('continue');if(!button)return;
const keys=['fbclid','utm_source','utm_medium','utm_campaign','utm_content','utm_term'],age=90*24*60*60;
const validFbc=v=>typeof v==='string'&&/^fb\.\d+\.\d{13}\..+$/s.test(v),validFbp=v=>typeof v==='string'&&/^fb\.\d+\.\d{13}\.\d{1,20}$/.test(v),clickFrom=v=>v.split('.').slice(3).join('.');
function readCookie(name){try{for(const part of document.cookie.split(';')){const i=part.indexOf('=');if(i>=0&&part.slice(0,i).trim()===name)return decodeURIComponent(part.slice(i+1).trim());}}catch{}return null;}
function writeCookie(name,value){try{document.cookie=name+'='+encodeURIComponent(value)+'; Max-Age='+age+'; Path=/; SameSite=Lax'+(location.protocol==='https:'?'; Secure':'');}catch{}}
function randomTenDigits(){try{const n=new Uint32Array(2);crypto.getRandomValues(n);return String(1000000000+((n[0]*2+(n[1]&1))%9000000000));}catch{return String(Math.floor(1000000000+Math.random()*9000000000));}}
let currentFbc=null,currentFbp=null;
function update(){
 const query=new URLSearchParams(location.search),fbclid=query.get('fbclid'),cookieFbc=readCookie('_fbc'),cookieFbp=readCookie('_fbp'),candidates=[cookieFbc,currentFbc,query.get('fbc')].filter(validFbc);
 const fbc=fbclid?(candidates.find(v=>clickFrom(v)===fbclid)||'fb.1.'+Date.now()+'.'+fbclid):(candidates[0]||null),fbp=[cookieFbp,currentFbp,query.get('fbp')].find(validFbp)||'fb.1.'+Date.now()+'.'+randomTenDigits();
 currentFbc=fbc;currentFbp=fbp;
 if(fbc&&fbc!==cookieFbc)writeCookie('_fbc',fbc);if(fbp!==cookieFbp)writeCookie('_fbp',fbp);
 const data=Object.fromEntries(keys.map(k=>[k,query.get(k)]));Object.assign(data,{fbc,fbp});
 try{sessionStorage.setItem('meta_click_tracking',JSON.stringify(data));}catch{}
 try{localStorage.setItem('meta_click_tracking',JSON.stringify(data));}catch{}
 if(fbc)query.set('fbc',fbc);else query.delete('fbc');query.set('fbp',fbp);button.href='/go?'+query.toString();
}
update();button.addEventListener('click',update);
})();
