'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),{once}=require('node:events');
const {createApp}=require('../server');
test('HTTP: página, redirect direto, troca de clique, debug, arquivo e admin',async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'meta-study-')),file=path.join(dir,'clicks.jsonl');
 const app=await createApp({env:{ADMIN_KEY:'test-key',BRAND_NAME:'<marca>'},file,log:{warn(){},error(){}}});
 const server=app.listen(0,'127.0.0.1');await once(server,'listening');t.after(async()=>{await new Promise(r=>server.close(r));await fs.rm(dir,{recursive:true,force:true});});
 const get=(route,options={})=>fetch('http://127.0.0.1:'+server.address().port+route,{redirect:'manual',...options});
 assert.match(await(await get('/?fbclid=TESTE123')).text(),/href="\/go\?fbclid=TESTE123"/);
 const a=await get('/go?fbclid=TESTE123');assert.equal(a.status,302);
 const first=new URL(a.headers.get('location'),'http://localhost');assert.match(first.searchParams.get('fbc'),/\.TESTE123$/);
 const b=await get('/go?fbclid=TESTE456',{headers:{cookie:'_fbc='+first.searchParams.get('fbc')}});
 const second=new URL(b.headers.get('location'),'http://localhost');assert.match(second.searchParams.get('fbc'),/\.TESTE456$/);assert.notEqual(first.searchParams.get('click_id'),second.searchParams.get('click_id'));
 assert.match(await(await get(second.pathname+second.search)).text(),/TESTE456/);
 assert.equal((await get('/admin/clicks?key=bad')).status,401);const entries=await(await get('/admin/clicks?key=test-key')).json();assert.equal(entries.length,2);assert.equal(entries[0].params.fbclid,'TESTE456');assert.equal((await fs.readFile(file,'utf8')).trim().split('\n').length,2);assert.deepEqual(await(await get('/health')).json(),{ok:true});
});
