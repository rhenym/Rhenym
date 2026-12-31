import * as c from '../src/crypto.js'; import assert from 'node:assert';
const p=c.newPhrase(); assert(c.checkPhrase(p).ok); assert(!c.checkPhrase(p.split(' ').slice(1).join(' ')).ok);
const known='abandon '.repeat(23)+'art'; assert(c.checkPhrase(known).ok); assert(!c.checkPhrase('abandon '.repeat(24)).ok);
const a=c.identity(known),b=c.identity(p),z=c.identity(c.newPhrase());
let t=Date.now(); const n=await c.nameOf(a.pub,0); console.log('name',n,Date.now()-t,'ms', await c.nameOf(a.pub,1)); assert(c.NAME_RE.test(n)); assert.equal(n,await c.nameOf(c.identity('  ABANDON, '.repeat(23)+'art').pub,0)); assert.equal(c.cleanName(n.replaceAll('-',' ').toUpperCase()),n);
const addr='7sVjiMrPYZrDWRujku9QLxgE8noT7NTgBAqizCsu7AoK.E3mvZTHQCdBvhfr178Swx9g4QG3kkRUun7YnToLMcMbM@2BuMSfMW3zpeAjKXyKLhmY4QW1DXurrtSPEJ6CjX3SEh';
const card=c.makeCard(a,n,0,'Аня',addr,Math.floor(Date.now()/1000)); const code=c.cardCode(card); console.log('code len',code.length);
assert.deepEqual(await c.readCode(code),card); assert.deepEqual(await c.eventToCard(c.cardEvent(card)),card);
await assert.rejects(c.verifyCard({...card,nick:'x'})); await assert.rejects(c.verifyCard({...card,name:'babab-babab-00'}));
const forged=c.makeCard(z,n,0,'Аня',addr,card.at); await assert.rejects(c.verifyCard(forged),/name/);
const m=c.encrypt(a,c.hex(b.x),{body:'привет'}); const r=c.decrypt(b,m); assert.equal(r.x,c.hex(a.x)); assert.equal(r.msg.body,'привет');
assert.throws(()=>c.decrypt(z,m)); for(const i of [0,5,40,100,m.length-1]){const q=m.slice();q[i]^=1;assert.throws(()=>c.decrypt(b,q));}
assert.equal(c.encrypt(a,c.hex(b.x),{body:'a'}).length,c.encrypt(a,c.hex(b.x),{body:'a'.repeat(500)}).length);
assert.equal(c.safety(a.pub,b.pub),c.safety(b.pub,a.pub)); console.log('safety',c.safety(a.pub,b.pub),'ok');
