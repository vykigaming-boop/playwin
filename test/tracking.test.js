'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {resolveIds,validateDestination,destinationFor,anonymizeIp}=require('../server');
const now=1796947200000,old='fb.1.'+now+'.OLD';
test('clique direto gera IDs',()=>{const ids=resolveIds(new URLSearchParams('fbclid=TESTE123'),{},now);assert.equal(ids.fbc,'fb.1.'+now+'.TESTE123');assert.match(ids.fbp,/^fb\.1\.\d{13}\.\d{10}$/);});
test('novo clique rejeita fbc antigo',()=>assert.equal(resolveIds(new URLSearchParams({fbclid:'NEW',fbc:old}),{_fbc:old},now).fbc,'fb.1.'+now+'.NEW'));
test('mesmo clique preserva timestamp',()=>assert.equal(resolveIds(new URLSearchParams('fbclid=OLD'),{_fbc:old},now+500).fbc,old));
test('destino HTTPS .bet.br',()=>{assert.ok(validateDestination('https://example.bet.br'));for(const v of ['','http://example.bet.br','https://example.bet.br.evil.test','https://evil.test','https://bet.br'])assert.equal(validateDestination(v),null);});
test('preserva parâmetros fixos',()=>{const url=new URL(destinationFor(validateDestination('https://example.bet.br/?utm_source=fixed'),new URLSearchParams('utm_source=facebook&x=1&x=2'),{fbc:old,fbp:'browser'},'uuid'));assert.equal(url.searchParams.get('utm_source'),'fixed');assert.deepEqual(url.searchParams.getAll('x'),['1','2']);assert.equal(url.searchParams.get('click_id'),'uuid');});
test('IP reduzido',()=>{assert.equal(anonymizeIp('192.168.1.37'),'192.168.1.0');assert.equal(anonymizeIp('2001:db8:1234:5678::1'),'2001:db8:1234::');});

test('lista de domínios fictícios apenas no teste local',()=>{
 const env={NODE_ENV:'test',TEST_ALLOWED_HOSTS:'example.com,example.org,unknown.test'};
 assert.ok(validateDestination('https://example.com/demo',env));
 assert.ok(validateDestination('https://example.org',env));
 for(const v of ['https://example.net','https://unknown.test','http://example.com','https://example.com.other.test','https://example.com:8443','https://user@example.com'])assert.equal(validateDestination(v,env),null);
 assert.equal(validateDestination('https://example.com',{...env,NODE_ENV:'production'}),null);
 assert.equal(validateDestination('https://example.com',{...env,RAILWAY_ENVIRONMENT_ID:'production'}),null);
});
