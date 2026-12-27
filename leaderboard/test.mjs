import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import worker from './worker/index.js';
const sqlite = new DatabaseSync(':memory:');
sqlite.exec(readFileSync('drizzle/0000_leaderboard.sql','utf8'));
const env={DB:{prepare(sql) {return {bind(...args){return {
  run:async()=>({meta:{changes:Number(sqlite.prepare(sql).run(...args).changes)}}),
  first:async()=>sqlite.prepare(sql).get(...args)
}},all:async()=>({results:sqlite.prepare(sql).all()})}}}};
const origin='https://neo4uo.github.io';
const call=(path,options={})=>worker.fetch(new Request('https://test.example'+path,options),env);
const run=async()=> {
  const res=await call('/api/runs',{method:'POST',headers:{origin}});
  assert.equal(res.status,201); return (await res.json()).token;
};
const submit=(token,nickname,score,wave=1,elapsed=5)=>call('/api/scores',{method:'POST',headers:{origin,authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify({nickname,score,wave,elapsed})});
assert.equal((await call('/api/runs',{method:'POST',headers:{origin:'https://other.example'}})).status,403);
assert.equal((await call('/api/scores',{method:'OPTIONS',headers:{origin}})).status,204);
assert.deepEqual((await (await call('/api/leaderboard')).json()).scores,[]);
const token=await run();
assert.equal((await submit(token,'Larry',100)).status,201);
assert.equal((await submit(token,'Larry',100)).status,200);
assert.equal((await submit(token,'Larry',200)).status,409);
assert.equal((await submit(await run(),'bad@email',10)).status,400);
assert.equal((await submit(await run(),'Charlotte',150)).status,201);
assert.equal((await submit(await run(),'larry',200)).status,201);
assert.equal((await submit(await run(),'Tester',170)).status,201);
assert.equal((await submit(await run(),'Fourth',90)).status,201);
assert.equal((await submit(await run(),'Invalid',99999990)).status,400);
const leaderboard=await (await call('/api/leaderboard')).json();
assert.deepEqual(leaderboard.scores.map(s=>[s.nickname,s.score]),[['larry',200],['Tester',170],['Charlotte',150]]);
console.log('All API tests passed: CORS, public reads, session auth, duplicate submission, validation, ordering, distinct names, top three.');
