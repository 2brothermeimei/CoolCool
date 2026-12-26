// Deterministic component benchmark. Run with node scripts/chrono-balance.mjs.
import assert from 'node:assert/strict';
import {registerChronoSkills} from '../ro-survivors-frontend-2026-12-02/standalone-chrono-walker.js';
import {tickChronoCombat,chronoFieldSlow,chronoOutgoing} from '../ro-survivors-frontend-2026-12-02/standalone-chrono-combat.js';
import {CHRONO_JOB,CHRONO_KEYS,chronoRanks,chronoLoadout,
  CHRONO_PAW as paw,CHRONO_FIELD as field,CHRONO_WHEEL as wheel,CHRONO_CHIME as chime
} from '../ro-survivors-frontend-2026-12-02/standalone-chrono-talents.js';

const base={
  mark:5,tip:3,field:1,field_area:2,edge:2,
  reach:5,stride:3,wheel:1,wheel_width:2,wheel_damage:2,
  pace:5,focus:3,chime:1,chime_area:2,chime_damage:2,paw_might:2,
};
const builds={
  均衡:{...base,edge:5,wheel_damage:5,chime_damage:5},
  刻痕:{...base,edge:5,heavy:5,hunt:1},
  飛輪:{...base,wheel_damage:5,wheel_turn:5,wheel_first:1},
  共鳴:{...base,chime_damage:5,chime_grace:5,chime_single:1},
};
const sum=a=>a.reduce((x,y)=>x+y,0);
function load(ranks){
  const raw={};
  for(const node of CHRONO_KEYS){
    const rank=ranks[node.key]??0;
    if(!rank)continue;
    assert(Number.isInteger(rank)&&rank>0&&rank<=node.cap,node.key);
    const branch=CHRONO_KEYS.filter(n=>n.branch===node.branch);
    assert(sum(branch.filter(n=>n.row<node.row).map(n=>ranks[n.key]??0))>=5*node.row,node.key);
    for(const req of node.req)assert.equal(ranks[req],branch.find(n=>n.key===req).cap,node.key);
    if(node.side)assert.equal(branch.filter(n=>n.side&&ranks[n.key]).length,1);
    raw[node.id]=rank;
  }
  assert.equal(sum(Object.values(raw)),50);
  assert.deepEqual(chronoLoadout([field,wheel,chime],raw,'검'),[paw,field,wheel,chime]);
  return chronoRanks(raw);
}
const dt=1/60, seconds=120;
// Supply only the native scheduling and normalized power needed by the actual skills.
class Weapon {
  constructor(id){this.id=id;this.timer=0;this.casts=0;}
  power(g){return this.id===chime?1+.02*g.loadout.chronoRanks.focus:1+.02*g.loadout.chronoRanks.paw_might;}
  mod(g){return {dmg:this.power(g)-1};}
  finalCooldown(){return this.cdBase??this.cooldown();}
  step(delta,g){
    this.timer-=delta;
    if(this.timer>1e-9)return;
    if(!this.fire(g)){this.timer=.15;return;}
    this.casts++;
    this.timer=this.finalCooldown(g)+(this.cdExtra??0);
  }
}
const registry={};
registerChronoSkills(registry,Weapon,{});
const line=Array.from({length:8},(_,i)=>[15+i*14,0]);
const ring=Array.from({length:8},(_,i)=>[55*Math.cos(i*Math.PI/4),55*Math.sin(i*Math.PI/4)]);
function run(build,points,boss=false){
  const targets=points.map(([x,y])=>({x,y,hp:1e8,def:{boss}}));
  const queue=[],totals={[paw]:0,[wheel]:0,[chime]:0},hits={...totals};
  const player={x:0,y:0,facingX:1,facingY:0,castLock:0,sprite:{play(){}}};
  const game={
    player,classDef:{id:CHRONO_JOB},time:0,state:'playing',
    loadout:{chronoRanks:load(build),weapon:{wtype:'검'}},
    weapons:[paw,field,wheel,chime].map(id=>registry[id].create()),
    fxRoom:()=>false,enemiesInRadius:()=>targets,
    schedule(delay,fn){queue.push({at:this.time+delay,fn});},
    damageEnemy(e,value,{src}){e.hp-=value;totals[src]+=value;hits[src]++;},
    addBuff(){},
  };
  let slowed=0,weak=0;
  for(let frame=0;frame<seconds*60;frame++){
    game.time=frame/60;
    player.castLock=Math.max(0,player.castLock-dt*1000);
    if(queue.length&&queue[0].at<=game.time+1e-9)queue.shift().fn();
    for(const w of game.weapons)w.step(dt,game);
    tickChronoCombat(game,dt);
    if(chronoFieldSlow(targets[0],game.time)<1)slowed++;
    if(chronoOutgoing(targets[0],game.time)>0)weak++;
  }
  const casts=Object.fromEntries(game.weapons.map(w=>[w.id,w.casts]));
  return {dps:sum(Object.values(totals))/seconds,casts,hits,slowed,weak,totals};
}
const scenarios={
  貼身頭目:[[[18,0]],true],
  中距頭目:[[[45,0]],true],
  直線八怪:[line],
  環繞八怪:[ring],
};
console.log('| 情境 | 配點 | 總 DPS | 出爪 | 擺針 | 鳴刻 | 開圈次數 |');
console.log('|---|---|---:|---:|---:|---:|---:|');
for(const [scene,args] of Object.entries(scenarios)){
  for(const [name,build] of Object.entries(builds)){
    const r=run(build,...args);
    assert.equal(r.casts[chime],Math.floor(seconds/2.25));
    assert.equal(r.casts[field]>0,args[1]===true||scene==='直線八怪');
    if(args[1])assert.equal(r.slowed,0);
    console.log('| '+[scene,name,r.dps.toFixed(2),...[paw,wheel,chime].map(id=>(r.totals[id]/seconds).toFixed(2)),r.casts[field]].join(' | ')+' |');
  }
}
// Equal-cost substitutions. Keep row prerequisites and all four skills.
const alt={
  整錶換展刻重刻追印:{...builds.刻痕,field_area:1,heavy:4,hunt:0,field_cd:3},
  擺頻換引線逆斬:{...builds.飛輪,wheel_turn:3,wheel_first:0,wheel_cd:3},
  穿弧路線:{...builds.飛輪,wheel_turn:0,wheel_first:0,wheel_cd:3,wheel_pierce:3},
  餘韻路線:{...builds.共鳴,chime_grace:0,chime_single:0,undertone:3,chime_debuff:3},
};
console.log('\n| 等點數替換 | 貼身頭目 DPS | 直線八怪 DPS | 直線擺針命中筆數 | 首怪餘韻覆蓋 |');
console.log('|---|---:|---:|---:|---:|');
for(const [name,b] of Object.entries({...builds,...alt})){
  const near=run(b,[[18,0]],true),many=run(b,line);
  console.log('| '+[name,near.dps.toFixed(2),many.dps.toFixed(2),many.hits[wheel],(many.weak/seconds/60*100).toFixed(1)+'%'].join(' | ')+' |');
}

console.log('\n| 距離 | 開圈次數 | 出爪命中 | 鳴刻釋放 | 刻痕總 DPS |');
console.log('|---:|---:|---:|---:|---:|');
for(const distance of [22,23,45,46,60,61,100,101,120,121]){
  const r=run(builds.刻痕,[[distance,0]],true);
  assert.equal(r.casts[field]>0,distance<=45);
  assert.equal(r.hits[paw]>0,distance<=60);
  assert.equal(r.casts[chime]>0,distance<=90*1.12);
  console.log('| '+[distance,r.casts[field],r.hits[paw],r.casts[chime],r.dps.toFixed(2)].join(' | ')+' |');
}
