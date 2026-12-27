const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
class El {
 constructor(id){this.id=id;this.hidden=false;this.disabled=false;this.value='';this.children=[];this.listeners={};}
 addEventListener(event,cb){this.listeners[event]=cb;}
 append(...children){this.children.push(...children);}
 replaceChildren(){this.children=[];}
 getContext(){return new Proxy({},{get:(o,k)=>o[k]??(()=>{}),set:(o,k,v)=>(o[k]=v,true)});}
 getBoundingClientRect(){return {left:0,right:360,top:0,bottom:640,width:360,height:640};}
 setPointerCapture(){}
}
const els=new Map();const el=id=>els.get(id)||els.set(id,new El(id)).get(id);
const document={querySelector:el,createElement:()=>new El(),hidden:false,addEventListener:(name,fn)=>document[name]=fn};
const window={addEventListener:(name,fn)=>window[name]=fn};
let submitted=null;
const fetch=async(url,opts={})=>{
 const path=new URL(url).pathname;
 if(path==='/api/runs')return new Response(JSON.stringify({token:'test-token'}));
 if(path==='/api/scores'){assert.equal(opts.headers.Authorization,'Bearer test-token');submitted=JSON.parse(opts.body);return new Response(JSON.stringify({scores:[submitted]}));}
 return new Response(JSON.stringify({scores:[{nickname:'Beta',score:500,wave:3}]}));
};
const context=vm.createContext({document,window,fetch,AbortSignal,performance,console,requestAnimationFrame:()=>{},localStorage:{getItem:()=>null,setItem:()=>{}}});
const run=source=>vm.runInContext(source,context);
const source=fs.readFileSync('index.html','utf8').match(/<script>([\s\S]*?)<\/script>/)[1];run(source);
(async()=>{
 await new Promise(r=>setImmediate(r));
 assert.equal(el('#leaders').children[0].children[1].textContent,'Beta');
 el('#play').onclick();assert.equal(run('playing'),true);
 el('#pause').onclick();assert.equal(run('paused'),true);const frozen=run('t');run('loop(last+40)');assert.equal(run('t'),frozen);
 el('#resume').onclick();assert.equal(run('paused'),false);
 el('#c').onpointerdown({pointerId:1,clientX:120,clientY:555});
 el('#c').onpointerup({pointerId:1});assert.equal(run('paused'),true);
 el('#resume').onclick();window.blur();assert.equal(run('paused'),true);
 el('#resume').onclick();document.hidden=true;document.visibilitychange();assert.equal(run('paused'),true);document.hidden=false;
 el('#resume').onclick();assert.ok(run('pickupAt>=6&&pickupAt<88'));
 run('pickup={x,y:540};pickupSpawned=true;fire=0;shots=[];update(.01)');
 assert.equal(run('spreader'),true);assert.equal(run('JSON.stringify(shots.map(s=>s.angle))'),'[-0.32,0,0.32]');
 run('t=100;update(.01)');assert.equal(run('spreader&&wave===6'),true);
 run('score=550;t=103;wave=6;endGame()');el('#nickname').value='Larry';
 await el('#scoreForm').listeners.submit({preventDefault(){}});
 assert.equal(submitted.nickname,'Larry');assert.equal(submitted.score,550);assert.equal(submitted.wave,6);assert.equal(run('submitted'),true);
 assert.equal(el('#submitScore').textContent,'SCORE SAVED');
 el('#again').onclick();
 assert.equal(run('!spreader&&playing&&!paused&&score===0'),true);
 console.log('Game logic tests passed: manual pause, frozen clock, release pause, blur/visibility pause, timed pickup, cone shot, persistent upgrade, score submit and restart.');
})().catch(e=>{console.error(e);process.exitCode=1});
