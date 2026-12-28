import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  CHRONO_JOB, CHRONO_MOON, CHRONO_PAW, CHRONO_SWORD_BODY, MOON,
  chronoBody, chronoSlowFactor, chronoPawTravelLimit, inChronoSector, registerChronoSkills,
} from "../ro-survivors-frontend-2026-12-02/standalone-chrono-walker.js";
const root = new URL("../ro-survivors-frontend-2026-12-02/assets/", import.meta.url);
const json = file => JSON.parse(readFileSync(new URL(file, root)));
const enemy = (x, y, extras = {}) => ({ x, y, def: {}, ...extras });
function setup(type = "검") {
  const registry = {};
  class Weapon {
    constructor(id) { this.id = id; }
    power() { return 2; }
    mod() { return { dmg: this.power() - 1 }; } // Native mod already includes power.
  }
  registerChronoSkills(registry, Weapon, {});
  const hits = [], queue = [], enemies = [];
  const game = {
    state: "playing", classDef: { id: CHRONO_JOB }, time: 0, loadout: { weapon: { wtype: type } },
    player: { x: 0, y: 0, facingX: 1, facingY: 0, sprite: {
      play(action) { this.action = action; },
    } },
    fxRoom: () => false,
    enemiesInRadius: () => enemies,
    damageEnemy(target, damage, effects) { hits.push({target, damage, effects, time: this.time}); },
    schedule(delay, callback) { queue.push({ at: this.time + delay, callback }); },
  };
  function advance(to) {
    while (queue.some(e => e.at <= to + 1e-9)) {
      queue.sort((a, b) => a.at - b.at);
      const { at, callback } = queue.shift();
      game.time = at;
      callback();
    }
    game.time = to;
  }
  return { game, hits, enemies, advance, paw: registry[CHRONO_PAW].create(), moon: registry[CHRONO_MOON].create() };
}
test("the registered sword sheet uses the trial frames and inserts only a 100 ms hold", () => {
  const { characters, icons } = json("manifest.json");
  assert.equal(chronoBody("단검"), CHRONO_JOB);
  assert.equal(chronoBody("검"), CHRONO_SWORD_BODY);
  assert.equal(chronoBody("양손검"), CHRONO_SWORD_BODY);
  for (const id of [CHRONO_PAW, CHRONO_MOON]) assert.ok(readFileSync(new URL(icons[id], root)).length > 0);
  const sword = json(characters.bodies[CHRONO_SWORD_BODY].m.json);
  assert.equal(characters.bodies[CHRONO_SWORD_BODY].f.json, characters.bodies[CHRONO_SWORD_BODY].m.json);
  const motion = sword.actions.chrono_moon_cast;
  assert.equal(motion.delay, 100);
  motion.dirs.forEach((frames, i) => {
    assert.equal(frames.length, 10);
    assert.deepEqual(frames.slice(0, 5), sword.actions.attack2.dirs[i].slice(0, 5));
    assert.deepEqual(frames[5], frames[4]);
    assert.deepEqual(frames[6], sword.actions.attack2.dirs[i][5]);
    assert.equal((6 - 2) * motion.delay, MOON.delay * 1000);
  });
});
test("the 240-degree sector includes its edges and leaves the rear 120 degrees open", () => {
  const { halfAngle, radius } = MOON;
  const inside = (angle, distance = radius) =>
    inChronoSector({x: 0,y: 0}, 0, radius, halfAngle,
      {x: Math.cos(angle) * distance, y: Math.sin(angle) * distance});
  assert.ok(inside(halfAngle) && inside(-halfAngle) && inside(Math.PI / 2));
  assert.ok(!inside(halfAngle + .001) && !inside(Math.PI));
  assert.ok(!inside(0, radius + 1));
});
test("the first crescent only slows normal enemies; the second tests the original sector once", () => {
  const { game, hits, enemies, advance, moon } = setup();
  const boss = enemy(130, 10, { def: { boss: true } });
  const inside = enemy(90, 20);
  const later = enemy(-100, 0);
  const leave = enemy(50, 30);
  const wall = enemy(100, 100);
  const far = enemy(221, 0);
  const elite = enemy(100, -70, { elite: true });
  game.walk = { lineClear: (...[, , , y]) => y !== 100 };
  enemies.push(boss, inside, later, leave, wall, far, elite, inside);
  assert.ok(moon.fire(game));
  assert.equal(game.player.sprite.action, "chrono_moon_cast");
  advance(.2);
  assert.equal(hits.length, 0);
  assert.equal(chronoSlowFactor(inside, .3), .65);
  assert.equal(chronoSlowFactor(boss, .3), 1);
  assert.equal(chronoSlowFactor(elite, .3), 1);
  assert.equal(chronoSlowFactor(wall, .3), 1);
  game.player.x = -130;
  game.player.facingX = -1;
  later.x = 190;
  leave.x = 300;
  advance(.59);
  assert.equal(hits.length, 0);
  advance(.600001);
  assert.deepEqual(hits.map(h => h.target), [boss, inside, later, elite]);
  assert.ok(hits.every(h => Math.abs(h.damage - 97.2) < 1e-8 && h.effects.fromX === 0));
  assert.equal(chronoSlowFactor(inside, .61), 1);
});
test("the paw hits only the closest enemy; actual sword category gates the moon", () => {
  const { game, hits, enemies, advance, moon, paw } = setup("단검");
  enemies.push(enemy(30, 5), enemy(20, 1), enemy(-10, 0), enemy(61, 0));
  assert.equal(moon.fire(game), false);
  assert.equal(hits.length, 0);
  assert.ok(paw.fire(game));
  advance(.2);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].target, enemies[1]);
  assert.equal(hits[0].damage, 72);
  assert.equal(hits[0].effects.src, CHRONO_PAW);
});
test("a defeated caster cannot resolve the second crescent", () => {
  const { game, hits, enemies, advance, moon } = setup("양손검");
  enemies.push(enemy(30, 0));
  assert.ok(moon.fire(game));
  advance(.3);
  game.player.dead = true;
  advance(.65);
  assert.equal(hits.length, 0);
});

import {
  CHRONO_KEYS, CHRONO_TREES, CHRONO_SWEEP, CHRONO_GUARD, CHRONO_FIELD, CHRONO_WHEEL, CHRONO_CHIME,
  chronoLoadout, chronoRanks, registerChronoTalents,
} from "../ro-survivors-frontend-2026-12-02/standalone-chrono-talents.js";
import {
  chronoLeaveMark, chronoFieldSlow, chronoOutgoing, tickChronoCombat, clearChronoCombat,
} from "../ro-survivors-frontend-2026-12-02/standalone-chrono-combat.js";

function full(type="검",ranks={}) {
  const s=setup(type);
  const registry={};
  class Native {
    constructor(id) { this.id=id;this.casts=0; }
    mod(){return {dmg:0};}
    power(){return 1;}
    finalCooldown(){return this.cdBase??this.cooldown();}
  }
  registerChronoSkills(registry,Native,{});
  const g=s.game;
  g.weapons=Object.values(registry).map(info=>info.create());
  g.loadout.chronoRanks=ranks;
  const buff={};g.addBuff=(key,val,time)=>buff[key]={val,time};
  return {...s,buff,weapon:id=>g.weapons.find(w=>w.id===id)};
}
test("every tree node has rank metadata, approved icon, and valid native prerequisite", () => {
  assert.equal(CHRONO_KEYS.length,42);
  assert.deepEqual(CHRONO_TREES.map(t=>t.rows.flat().length),[10,10,10,12]);
  const icons=json("manifest.json").icons;
  for(const node of CHRONO_KEYS) {
    assert.ok(readFileSync(new URL(icons[node.icon],root)).length);
    assert.ok(node.desc(1));
    for(const key of node.req)assert.ok(CHRONO_KEYS.some(n=>n.key===key&&n.branch===node.branch&&n.row<=node.row));
  }
  registerChronoTalents((job,tree)=>{
    assert.equal(job,CHRONO_JOB);
    for(let i=0;i<3;i++)assert.equal(new Set(tree[i].talents.filter(n=>n.row===4).map(n=>n.spec.path)).size,2);
  });
  const learned=Object.fromEntries(CHRONO_KEYS.filter(n=>n.skill).map(n=>[n.id,1]));
  const order=[CHRONO_MOON,CHRONO_SWEEP,CHRONO_GUARD,CHRONO_FIELD,CHRONO_WHEEL,CHRONO_CHIME];
  assert.deepEqual(chronoLoadout(order,learned,"검"),[CHRONO_PAW,...order.slice(0,3)]);
  assert.deepEqual(chronoLoadout(order,learned),[CHRONO_PAW,...order.slice(1,4)]);
  assert.deepEqual(chronoLoadout([CHRONO_MOON],{},"검"),[CHRONO_PAW]);
  assert.equal(chronoRanks({"chrono_walker_1.0.mark":200}).mark,5);
});
test("sweep reaches both sides but is one immediate hit; guard requires three nearby enemies",()=>{
  const {game,weapon,enemies,hits,buff}=full("검",{sweep_arc:4,guard_time:4});
  enemies.push(enemy(53,0),enemy(-7,45),enemy(-7,-45),enemy(-20,0),enemy(89,0));
  assert.ok(weapon(CHRONO_SWEEP).fire(game));
  assert.deepEqual(hits.map(h=>h.target),enemies.slice(0,3));
  assert.ok(hits.every(hit=>hit.effects.src===CHRONO_SWEEP&&Math.abs(hit.damage-30.6)<1e-8));
  assert.ok(weapon(CHRONO_GUARD).fire(game));
  assert.deepEqual(buff.chronoGuard,{val:.2,time:1.4});
  enemies.splice(1);
  assert.equal(weapon(CHRONO_GUARD).fire(game),false);
});
test("sweep displays five frames in 350 ms without moving the hit",()=>{
  const {game,weapon,enemies,hits}=full();
  enemies.push(enemy(42,0));
  game.player.sprite.duration=500;
  assert.ok(weapon(CHRONO_SWEEP).fire(game));
  const {sprite,castLock}=game.player;
  assert.equal(castLock,350);
  assert.equal(sprite.duration/sprite.speed,castLock);
  assert.deepEqual(hits.map(h=>h.time),[0]);
});
test("walk follows actual travel, including turns, speed changes and a blocked step",()=>{
  const {game}=setup(),p=game.player,sprite=p.sprite;
  const body={position:{set(x,y){body.x=x;body.y=y}}};
  Object.assign(sprite,{actionName:"walk",speed:1,time:0,duration:760,
    sprites:new Map([["body",body]]),refresh(){}});
  p.moving=true;
  tickChronoCombat(game,1/60);
  function step(dx,dy,dt=1/60){
    p.x+=dx;p.y+=dy;
    sprite.time+=sprite.speed*dt*1000;
    tickChronoCombat(game,dt);
  }
  step(3,0);
  assert.ok(body.x>0&&body.x<=1.5&&body.y===0);
  for(let i=0;i<7;i++)step(0,3);
  assert.ok(body.x===0&&body.y<0&&body.y>=-1.5);
  step(0,-2,1/30);
  assert.ok(Math.abs(sprite.time-26/68*760)<1e-6);
  const t=sprite.time;
  step(0,0);
  assert.equal(sprite.speed,0);
  assert.ok(Math.abs(sprite.time-t)<1e-6);
  step(100,0);
  assert.ok(Math.abs(sprite.speed-.76*3.6)<1e-6);
  p.castLock=100;sprite.speed=1;
  step(0,0);
  assert.equal(sprite.speed,1);
});
test("wheel flies during paw recovery, then requests a single cast",()=>{
  const {game,weapon,enemies,hits}=full();
  enemies.push(enemy(45,0));
  const poses=[],p=game.player;
  p.pose=name=>poses.push(name);
  p.chronoPose={};
  assert.ok(weapon(CHRONO_WHEEL).fire(game));
  for(let i=0;i<10;i++)tickChronoCombat(game,1/60);
  assert.equal(hits.length,1);
  p.chronoPose=null;p.castLock=40;
  tickChronoCombat(game,1/60);
  assert.deepEqual(poses,[]);
  p.castLock=0;
  for(let i=0;i<4;i++)tickChronoCombat(game,1/60);
  assert.deepEqual(poses,["cast"]);
});
test("disabled or returned wheels cannot leave a delayed cast behind",()=>{
  for(const disable of [true,false]){
    const {game,weapon,enemies}=full();
    enemies.push(enemy(45,0));
    game.player.pose=()=>assert.fail("stale cast");
    game.player.chronoPose={};
    assert.ok(weapon(CHRONO_WHEEL).fire(game));
    if(disable)game.disabledSkills=new Set([CHRONO_WHEEL]);
    for(let i=0;i<(disable?1:60);i++)tickChronoCombat(game,1/60);
    game.player.chronoPose=null;
    game.disabledSkills?.clear();
    tickChronoCombat(game,1/60);
    assert.ok(weapon(CHRONO_WHEEL).aim(game));
  }
});
test("mark arms and persists without overwriting, its circle affects newcomers and ignores bosses",()=>{
  const {game,weapon,enemies}=full("검",{mark:5,linger:1,field_area:4,field_life:3,field_cd:3});
  const normal=enemy(0,0),boss=enemy(14,0,{def:{boss:true}});
  enemies.push(normal,boss);
  chronoLeaveMark(game,{x:0,y:0});game.time=.3;
  chronoLeaveMark(game,{x:300,y:0});
  assert.equal(weapon(CHRONO_FIELD).fire(game),false);
  game.time=.4;
  const field=weapon(CHRONO_FIELD);
  assert.ok(field.fire(game));
  assert.equal(field.finalCooldown(game),3.25);
  assert.equal(chronoFieldSlow(normal,.5),.65);
  assert.equal(chronoFieldSlow(boss,.5),1);
  const late=enemy(63,0);
  enemies.push(late);
  tickChronoCombat(game,1/60);
  assert.equal(chronoFieldSlow(late,1),.8);
  late.x=69;
  assert.equal(chronoFieldSlow(late,1),1);
  clearChronoCombat(game);
  assert.equal(chronoFieldSlow(normal,3),1);
});
test("returning blade hits each leg once and return can deal more than the outward hit",()=>{
  const {game,weapon,enemies,hits}=full("검",{reach:5,wheel_first:1,wheel_damage:5});
  const target=enemy(90,0);enemies.push(target,target);
  const wheel=weapon(CHRONO_WHEEL);
  assert.ok(wheel.fire(game));
  assert.equal(wheel.fire(game),false);
  for(let i=0;i<90;i++){game.time+=1/60;tickChronoCombat(game,1/60);}
  assert.deepEqual(hits.map(h=>Math.round(h.damage*10)/10),[18,58.5]);
  assert.ok(wheel.aim(game));
});
test("three-beat chime holds full charge; an isolated target gets one hit and team guard",()=>{
  const {game,weapon,enemies,hits,buff}=full("검",{pace:5,chime_damage:5,chime_single:1,chime_guard:1,undertone:3});
  const enemy1=enemy(104,0);
  enemies.push(enemy1);
  const chime=weapon(CHRONO_CHIME);
  for(let i=0;i<150;i++){game.time+=1/60;chime.step(1/60,game);}
  assert.equal(hits.length,0);
  enemy1.x=85;
  chime.step(1/60,game);
  assert.equal(hits.length,1);
  assert.equal(hits[0].damage,65.25);
  assert.deepEqual(buff.chronoToneGuard,{val:.1,time:1});
  assert.equal(chronoOutgoing(enemy1,game.time),.09);
  assert.equal(chronoOutgoing(enemy1,game.time+2),0);
});

test("paw reach, normal damage card and passive bonuses are each applied once",()=>{
  const {game,weapon,enemies,hits,advance}=full("검",{tip:3,paw_might:5});
  const paw=weapon(CHRONO_PAW);
  enemies.push(enemy(71,0));
  game.stats={reachMult:1.1};
  assert.equal(paw.aim(game),null);
  // Native modifiers already contain the melee power from paw_might.
  paw.power=()=>1.1;
  paw.mod=()=>({dmg:1.2*paw.power()-1,reach:.12,hit:{critBonus:.05}});
  assert.ok(paw.fire(game));
  advance(.2);
  assert.equal(hits.length,1);
  assert.ok(Math.abs(hits[0].damage-36*1.1*1.2*1.12)<1e-8);
  assert.equal(hits[0].effects.critBonus,.05);
});

test("moon and sweep use upgraded sectors without expanding their rear angles",()=>{
  for(const [id,radius] of [[CHRONO_MOON,220],[CHRONO_SWEEP,88]]){
    const {game,weapon,enemies,hits,advance}=full();
    const skill=weapon(id);
    enemies.push(enemy(radius*1.1,0),enemy(radius*1.13,0),enemy(-10,0));
    assert.equal(skill.aim(game),null);
    skill.mod=()=>({area:.12,dmg:.2});
    assert.ok(skill.fire(game));
    advance(.61);
    assert.deepEqual(hits.map(x=>x.target),[enemies[0]]);
    assert.ok(Math.abs(hits[0].damage-36*(id===CHRONO_MOON?1.35:.85)*1.2)<1e-8);
  }
});

test("field and guard stack size or duration with talents, never mitigation",()=>{
  const {game,weapon,enemies,buff}=full("검",{mark:1,field_area:4,guard_time:4});
  const field=weapon(CHRONO_FIELD),guard=weapon(CHRONO_GUARD);
  field.mod=()=>({area:.12});
  guard.mod=()=>({duration:.25});
  enemies.push(enemy(10,0),enemy(30,0),enemy(50,0),enemy(76,0),enemy(78,0));
  chronoLeaveMark(game,game.player);
  game.time=.41;
  assert.ok(field.fire(game));
  assert.equal(chronoFieldSlow(enemies[3],.5),.8);
  assert.equal(chronoFieldSlow(enemies[4],.5),1);
  assert.ok(guard.fire(game));
  assert.deepEqual(buff.chronoGuard,{val:.2,time:1.75});
});

test("wheel area widens the hit band and native power is not squared",()=>{
  const {game,weapon,enemies,hits}=full();
  const wheel=weapon(CHRONO_WHEEL);
  wheel.power=()=>2;
  wheel.mod=()=>({area:.12,dmg:1});
  enemies.push(enemy(25,0),enemy(70,8.8),enemy(70,9.1));
  assert.ok(wheel.fire(game));
  for(let i=0;i<20;i++)tickChronoCombat(game,1/60);
  assert.deepEqual(hits.map(h=>h.target),enemies.slice(0,2));
  assert.deepEqual(hits.map(h=>h.damage),[36,36]);
});

test("chime area stacks with expansion and keeps the three-beat magic cadence",()=>{
  const {game,weapon,enemies,hits}=full("검",{focus:3,chime_area:4,pace:5});
  const chime=weapon(CHRONO_CHIME);
  chime.power=()=>1.06;
  chime.mod=()=>({area:.12,dmg:1.06*1.2-1});
  enemies.push(enemy(119,0),enemy(126,0));
  for(let i=0;i<134;i++)chime.step(1/60,game);
  assert.equal(hits.length,0);
  chime.step(1/60,game);
  assert.equal(hits.length,1);
  assert.ok(Math.abs(hits[0].damage-39.6*1.06*1.2)<1e-8);
});

test("paw keeps one windup of movement tolerance without extending acquisition", () => {
  for (const [x,y,count] of [[0,0,1],[30,0,1],[-30,0,1],[0,30,1],[-31,0,0]]) {
    const {game,enemies,hits,paw,advance}=setup();
    const target=enemy(45,0);
    enemies.push(target,enemy(-45,0));
    assert.ok(paw.fire(game));
    Object.assign(game.player,{x,y,facingX:-1});
    advance(.19);
    assert.equal(hits.length,0);
    advance(.21);
    assert.equal(hits.length,count,"movement "+[x,y]);
    if(count)assert.equal(hits[0].target,target);
  }
  const {enemies,paw,game}=setup();
  enemies.push(enemy(61,0),enemy(-10,0));
  assert.equal(paw.fire(game),false);
});

test("paw fallback follows neither a fleeing enemy nor a new target in the old sector",()=>{
  for(const invalidate of [
    (e)=>{e.x=61}, (e)=>{e.y=50}, (e)=>{e.dead=true}, (e)=>{e.removed=true},
    (e)=>{e.hiddenUntil=1}, (_,g)=>{g.player.dead=true}, (_,g)=>{g.state="over"},
    (_,g)=>{g.walk={lineClear:x=>x===0}}, (_,g)=>{g.walk={lineClear:x=>x!==0}},
    (_,g,enemies)=>{enemies.shift()},
  ]){
    const {game,enemies,hits,paw,advance}=setup();
    enemies.push(enemy(45,0),enemy(48,0));
    assert.ok(paw.fire(game));
    game.player.x=-30;
    invalidate(enemies[0],game,enemies);
    advance(.21);
    assert.equal(hits.length,0,String(invalidate));
  }
});

test("paw uses the nearest live impact target before considering the starting position",()=>{
  const {game,enemies,hits,paw,advance}=setup();
  enemies.push(enemy(45,0));
  assert.ok(paw.fire(game));
  game.player.x=-30;
  enemies.push(enemy(-5,0),enemy(-20,0));
  advance(.21);
  assert.deepEqual(hits.map(h=>h.target),[enemies[2]]);
});

test("paw falls back with upgraded reach, keeps the mark at the player and applies bonuses once",()=>{
  const {game,weapon,enemies,hits,advance}=full("검",{tip:3,mark:1});
  const paw=weapon(CHRONO_PAW);
  paw.mod=()=>({dmg:.2,reach:.12});
  enemies.push(enemy(66,0));
  assert.ok(paw.fire(game));
  game.player.x=-30;
  advance(.4);
  assert.equal(hits.length,1);
  assert.ok(Math.abs(hits[0].damage-36*1.2*1.12)<1e-8);
  assert.equal(hits[0].effects.fromX,-30);
  enemies.push(enemy(-30,0));
  advance(.61);
  assert.ok(weapon(CHRONO_FIELD).fire(game));
});

function fieldFixture() {
  const s=full("검",{mark:5,heavy:5,hunt:1});
  const { game, enemies, weapon, advance }=s;
  const boss=enemy(18,0,{hp:500,def:{boss:true}});
  enemies.push(boss);
  chronoLeaveMark(game,game.player);
  advance(.4);
  const field=weapon(CHRONO_FIELD);
  const strike=(outcome="damage")=>{
    const target=enemies[0];
    let amount;
    game.damageEnemy=(e,value)=>{
      assert.equal(e,target);
      amount=value;
      if(outcome==="damage")e.hp-=value;
      if(outcome==="kill"){e.hp=0;e.dead=true;e.removed=true;}
    };
    assert.ok(weapon(CHRONO_PAW).fire(game));
    advance(game.time+.51);
    game.player.castLock=0; // No sprite ticker in this isolated field test.
    return amount;
  };
  return {...s,boss,field,strike};
}

test("a blocked mark stays armed and a lone boss can trigger it without being slowed",()=>{
  const {game,boss,field}=fieldFixture();
  game.walk={lineClear:()=>false};
  assert.equal(field.aim(game),null);
  assert.equal(field.fire(game),false);
  game.walk.lineClear=()=>true;
  assert.ok(field.fire(game));
  assert.equal(chronoFieldSlow(boss,game.time),1);
  assert.equal(field.fire(game),false);
});

test("a claw visible from the player but blocked from the field preserves both first hits",()=>{
  const {game,field,strike}=fieldFixture();
  assert.ok(field.fire(game));
  game.player.x=10;
  game.walk={lineClear:x=>x!==0};
  assert.equal(strike(),36);
  game.walk.lineClear=()=>true;
  assert.ok(Math.abs(strike()-57.6)<1e-8);
  assert.equal(strike(),36);
});

test("zero damage preserves both bonuses and a lethal hit spends both",()=>{
  const {game,field,strike,enemies}=fieldFixture();
  assert.ok(field.fire(game));
  assert.ok(Math.abs(strike("immune")-57.6)<1e-8);
  assert.ok(Math.abs(strike("kill")-57.6)<1e-8);
  enemies[0]=enemy(16,0,{hp:500,elite:true});
  assert.equal(strike(),36);
});

test("the first normal kill spends heavy but leaves hunt for the first elite",()=>{
  const {game,field,strike,enemies,boss}=fieldFixture();
  assert.ok(field.fire(game));
  enemies[0]=enemy(12,0,{hp:1});
  assert.ok(Math.abs(strike("kill")-46.8)<1e-8);
  enemies[0]=boss;
  assert.ok(Math.abs(strike()-46.8)<1e-8);
  assert.equal(strike(),36);
});

test("paw into moon on the unlock frame restores the sword before playing the crescent",()=>{
  const {game,paw,moon,enemies}=setup();
  const sprite=game.player.sprite;
  const sword={body:"sword",chronoPawBody:"paw"};
  sprite.sheets=sword;
  sprite.setSheets=next=>{sprite.sheets=next;};
  enemies.push(enemy(35,0));
  assert.ok(paw.fire(game));
  assert.equal(sprite.sheets.body,"paw");
  assert.equal(moon.fire(game),false);
  game.player.castLock=0; // Player.update subtracts dt before clearing the pose next tick.
  assert.ok(moon.fire(game));
  assert.equal(sprite.sheets,sword);
  assert.equal(sprite.action,"chrono_moon_cast");
});

function actionFixture(){
  class Weapon {
    constructor(id){this.id=id;this.timer=0;this.casts=0;}
    mod(){return {dmg:0};}
    power(){return 1;}
    step(dt,g){
      this.timer-=dt;
      if(this.timer>0)return;
      if(g.disabledSkills.has(this.id)||!this.fire(g)){this.timer=.15;return;}
      this.casts++;
      this.timer=this.cooldown()+this.cdExtra;
    }
  }
  const {game,enemies,hits,advance}=setup();
  const registry={};
  registerChronoSkills(registry,Weapon,{});
  const [paw,moon,sweep]=game.weapons=[CHRONO_PAW,CHRONO_MOON,CHRONO_SWEEP].map(id=>registry[id].create());
  game.disabledSkills=new Set();
  enemies.push(enemy(35,0));
  const tick=()=>{
    advance(game.time+.01);
    game.player.castLock=Math.max(0,(game.player.castLock??0)-10);
    for(const weapon of game.weapons)weapon.step(.01,game);
  };
  return {game,enemies,hits,paw,moon,sweep,tick};
}

test("simultaneous attacks wait for the pose, not another idle interval or a second paw",()=>{
  const {game,hits,paw,moon,sweep,tick}=actionFixture();
  tick();
  assert.deepEqual([paw.casts,moon.casts,sweep.casts],[1,0,0]);
  assert.equal(moon.timer,0);
  for(let i=0;i<49;i++)tick();
  assert.equal(moon.casts,0);
  tick();
  assert.equal(moon.casts,1);
  assert.equal(game.player.sprite.action,"chrono_moon_cast");
  for(let i=0;i<99;i++)tick();
  assert.deepEqual(hits.map(h=>h.effects.src),[CHRONO_PAW,CHRONO_MOON]);
  tick();
  assert.deepEqual([paw.casts,moon.casts,sweep.casts],[1,1,1]);
  for(let i=0;i<35;i++)tick();
  assert.equal(paw.casts,2);
});

test("waiting attacks reacquire targets and respect disabled skills",()=>{
  const {game,enemies,moon,sweep,tick}=actionFixture();
  tick();
  enemies[0].dead=true;
  for(let i=0;i<51;i++)tick();
  assert.equal(moon.casts+sweep.casts,0);
  game.disabledSkills.add(CHRONO_MOON);
  enemies.push(enemy(35,0));
  for(let i=0;i<17;i++)tick();
  assert.equal(moon.casts,0);
  assert.equal(sweep.casts,1);
});

test("field contact uses enemy class, boss size and the original line of sight",()=>{
  for(const [extra,limit] of [
    [{def:{radius:41}},22], [{elite:true},35],
    [{def:{boss:"mini",radius:20}},45],
    [{def:{boss:"mvp",radius:41},elite:true},57],
    [{def:{boss:"mvp",radius:90}},60],
  ]){
    const {game,weapon,enemies,advance}=full("검",{mark:1,field_area:4});
    const field=weapon(CHRONO_FIELD);
    const target=enemy(limit+.01,0,extra);
    enemies.push(target);
    chronoLeaveMark(game,game.player);
    advance(.41);
    assert.equal(field.fire(game),false);
    target.x=limit;
    game.walk={lineClear:()=>false};
    assert.equal(field.fire(game),false);
    game.walk.lineClear=()=>true;
    assert.ok(field.fire(game));
    assert.equal(chronoFieldSlow(target,1),extra.def?.boss?1:.8);
  }
});

test("a large moving boss entering the mark can receive hunt without a radius talent",()=>{
  const {game,weapon,enemies,advance,hits}=full("검",{mark:5,heavy:5,hunt:1});
  const boss=enemy(64,0,{hp:500,def:{boss:"mvp",radius:41}});
  enemies.push(boss);
  chronoLeaveMark(game,game.player);
  advance(.4);
  const field=weapon(CHRONO_FIELD);
  assert.equal(field.fire(game),false);
  boss.x=57;
  assert.ok(field.fire(game));
  assert.ok(weapon(CHRONO_PAW).fire(game));
  advance(.61);
  assert.ok(Math.abs(hits[0].damage-57.6)<1e-8);
  assert.equal(chronoFieldSlow(boss,.61),1);
});

test("field duration stacks with field life without extending the opening slow",()=>{
  for(const rank of [0,3]){
    const {game,weapon,enemies,advance}=full("검",{mark:5,field_life:rank,linger:1});
    enemies.push(enemy(22,0));
    chronoLeaveMark(game,game.player);
    advance(.4);
    assert.ok(weapon(CHRONO_FIELD).fire(game));
    const until=.4+2+rank*.2;
    assert.equal(chronoFieldSlow(enemies[0],.89),.65);
    assert.equal(chronoFieldSlow(enemies[0],.91),.8);
    assert.equal(chronoFieldSlow(enemies[0],until-.001),.8);
    assert.equal(chronoFieldSlow(enemies[0],until),1);
  }
});

test("wheel returns to a moving caster, each target at most once per leg",()=>{
  for(const speed of [150,240,300]){
    for(const turn of [0,5]){
      const {game,weapon,enemies,hits}=full("검",{reach:5,wheel_turn:turn});
      const blade=weapon(CHRONO_WHEEL);
      enemies.push(enemy(70,0));
      assert.ok(blade.fire(game));
      const probe=enemy(0,0);
      let frame=0;
      do {
        game.time=++frame/60;
        game.player.y=speed*game.time;
        if(frame===33)enemies.push(probe); // Only after the outbound flight.
        probe.y=game.player.y;
        tickChronoCombat(game,1/60);
      } while(frame<33 || (!blade.aim(game)&&frame<130));
      assert.ok(frame<115,"returned before the 1.4 s return timeout");
      assert.deepEqual(hits.map(h=>h.target),speed===300?[enemies[0]]:[enemies[0],probe]);
    }
  }
});

test("wheel folds back at walls and cannot damage targets behind them",()=>{
  const {game,weapon,enemies,hits}=full("검",{reach:5});
  const blade=weapon(CHRONO_WHEEL);
  game.walk={lineClear:(_x,_y,x)=>x<100};
  enemies.push(enemy(65,0),enemy(110,0));
  assert.ok(blade.fire(game));
  for(let i=0;i<36;i++){game.time+=1/60;tickChronoCombat(game,1/60);}
  assert.ok(blade.aim(game));
  assert.deepEqual(hits.map(h=>h.target),[enemies[0],enemies[0]]);
});

test("chime preserves partial beats during grace and loses them after the deadline",()=>{
  for(const grace of [0,5]){
    const {game,weapon,enemies,hits}=full("검",{pace:5,chime_grace:grace});
    const chime=weapon(CHRONO_CHIME);
    enemies.push(enemy(60,0));
    const tick=n=>{for(let i=0;i<n;i++){game.time+=1/60;chime.step(1/60,game);}};
    tick(90);
    enemies[0].x=130;
    tick(91);
    enemies[0].x=60;
    tick(45);
    assert.equal(hits.length,grace?1:0);
    if(!grace){tick(45);assert.equal(hits.length,1);}
  }
});

test("chime senses its full upgraded radius without multiplying socket or passive bonuses twice",()=>{
  const {game,weapon,enemies,hits}=full("검",{pace:5,chime_area:2,focus:3});
  const skill=weapon(CHRONO_CHIME);
  // Baphomet (4147) plus one common area and one damage upgrade.
  game.stats={areaMult:1.2,damageMult:1.1};
  skill.power=g=>1+.02*g.loadout.chronoRanks.focus;
  skill.mod=g=>({area:1.32/g.stats.areaMult-1,dmg:skill.power(g)*1.2-1});
  const target=enemy(133.06,0);
  enemies.push(target);
  const tick=n=>{for(let i=0;i<n;i++){game.time+=1/60;skill.step(1/60,game);}};
  tick(135);
  target.x=133.05;
  game.walk={lineClear:()=>false};
  tick(135);
  game.walk.lineClear=()=>true;
  tick(134);
  assert.equal(hits.length,0);
  tick(1);
  assert.equal(hits.length,1);
  assert.ok(Math.abs(hits[0].damage-39.6*1.06*1.2)<1e-8);
});

test("sword appearance and moon eligibility follow equipment without changing saved slots or native basics",()=>{
  const read=name=>readFileSync(new URL("../build/"+name,root),"utf8");
  const native=read("soul_linker-JI7_ZzFw.js");
  const main=read("main-B5fPZH1M.js");
  assert.ok(main.includes("this.weaponBasic=bj((U=n.weapon)==null?void 0:U.wtype)"));
  assert.ok(main.includes("this.basicAttack=this.stats.infuse?p?vj:wj:y,this.addWeapon(this.basicAttack,!1)"));
  const table=native.match(/const oK=\{([^}]+)\};function SQ\(t\)\{return t&&oK\[t\]\|\|"atk_fist"\}/)[1];
  const basics=new Map([...table.matchAll(/([^,:]+):"([^"]+)"/g)].map(([,k,v])=>[k,v]));
  const slots=Object.freeze([CHRONO_MOON]);
  const talents={[CHRONO_KEYS.find(n=>n.key==="moon").id]:1};
  const {game,moon,enemies}=setup();
  enemies.push(enemy(25,0));
  for(const [type,basic,sword] of [["검","atk_sword",true],["양손검","atk_twohand",true],
    ["단검","atk_dagger",false],[undefined,"atk_fist",false],["검","atk_sword",true]]){
    game.loadout.weapon=type?{wtype:type}:undefined;
    assert.equal(basics.get(type)??"atk_fist",basic);
    assert.equal(chronoBody(type),sword?CHRONO_SWORD_BODY:CHRONO_JOB);
    assert.deepEqual(chronoLoadout(slots,talents,type),sword?[CHRONO_PAW,CHRONO_MOON]:[CHRONO_PAW]);
    assert.equal(Boolean(moon.aim(game)),sword);
  }
});

test("sword crescent applies socket area once and forwards hit effects only at burst",()=>{
  for(const type of ["검","양손검"]){
    const {game,moon,enemies,hits,advance}=setup(type);
    // Baphomet 4147, common area/damage upgrades and two ranks of paw might.
    game.stats={areaMult:1.2,damageMult:1.1};
    moon.power=()=>1.04;
    moon.mod=g=>({area:1.32/g.stats.areaMult-1,dmg:moon.power(g)*1.2-1,hit:{probe:true}});
    enemies.push(enemy(MOON.radius*1.31,0),enemy(MOON.radius*1.33,0));
    assert.ok(moon.fire(game));
    advance(.59);
    assert.equal(hits.length,0);
    advance(1);
    assert.equal(hits.length,1);
    assert.equal(hits[0].target,enemies[0]);
    assert.equal(hits[0].effects.src,CHRONO_MOON);
    assert.equal(hits[0].effects.probe,true);
    assert.ok(Math.abs(hits[0].damage-48.6*1.04*1.2)<1e-8);
  }
});

import {buffKey,effectiveBuff} from "../ro-survivors-frontend-2026-12-02/standalone-stealth.js";
import {runInNewContext} from "node:vm";

test("native defense resolves gear, guard overlap, expiry and the ordinary cap",()=>{
  const read=name=>readFileSync(new URL("../build/"+name,root),"utf8");
  const main=read("main-B5fPZH1M.js"),native=read("soul_linker-JI7_ZzFw.js");
  assert.ok(native.includes('de(4066,"orc_warrior","shield",2,[na(.08)])'));
  assert.ok(native.includes('na=Ka((t,e)=>t.damageReduction+=e'));
  const {game,weapon,enemies}=full("검",{guard_time:4,chime_guard:1,pace:5});
  enemies.push(enemy(30,0),enemy(40,0),enemy(50,0));
  game.stats={ext:{},armor:10,def:80,damageReduction:.08};
  game.buffs=new Map();
  game.buffValue=k=>effectiveBuff(game,k)?.value??0;
  game.monsterCardResistance=()=>0;
  // Run the bundled buff writer and mitigation closure with deterministic inputs.
  const add=main.match(/addBuff\(e,t,s,n,o\)\{[^]*?\}(?=addChargeBuff\()/)[0];
  game.addBuff=runInNewContext('({'+add+'}).addBuff',{buffKey});
  const defense=native.match(/vU=80;function xJ\(t\)\{[^}]+\}/)[0];
  const block=main.match(/let reduction, cap;\s*const r=\(\)=>\{[^]*?(?=let l=r\(\);)/)[0];
  const damage=runInNewContext('const '+defense+';const Jr=xJ;(function(e,t={},s=false,fire=false,magic=false){'+block+'return r()})');
  const hit=()=>damage.call(game,210);
  assert.equal(hit(),92);
  const guard=weapon(CHRONO_GUARD),chime=weapon(CHRONO_CHIME);
  guard.mod=()=>({duration:.25});
  assert.equal(guard.finalCooldown(game),8);
  for(let frame=1;frame<=135;frame++){
    game.time=frame/60;
    if(frame===60)assert.ok(guard.fire(game));
    chime.step(1/60,game);
  }
  assert.equal(game.buffValue("chronoToneGuard"),.1);
  assert.equal(hit(),72);
  game.stats.damageReduction=.65;
  assert.equal(hit(),25);
  game.stats.damageReduction=.08;
  game.time=2.75;
  assert.equal(hit(),82);
  game.time=3.25;
  assert.equal(hit(),92);
});

test("light and stride add to the same speed stat as a Chonchon card",()=>{
  const main=readFileSync(new URL("../build/main-B5fPZH1M.js",root),"utf8");
  const native=readFileSync(new URL("../build/soul_linker-JI7_ZzFw.js",root),"utf8");
  assert.ok(native.includes('de(4009,"chonchon","garment",1,[va(.05)])'));
  const card=runInNewContext(native.match(/va=Ka\(([^,]+,e\)=>t.speedMult\+=e),/)[1]);
  const stats={speedMult:1,powerMagic:1,powerMelee:1};
  card(stats,.05);
  const raw=Object.fromEntries(CHRONO_KEYS.filter(n=>["light","stride"].includes(n.key)).map(n=>[n.id,n.cap]));
  const apply=main.match(/o\.push\((stats=>\{stats.powerMelee\+=\.02\*chronoBuild[^}]+\})\)/)[1];
  runInNewContext(apply,{chronoBuild:chronoRanks(raw)})(stats);
  assert.ok(Math.abs(stats.speedMult-1.13)<1e-10);
});

test("bare and sword atlases share eight-way timing and keep every crop inside the image",()=>{
  const bare=json("parts/body_chrono_walker_1_m.json");
  const sword=json("parts/body_chrono_walker_1_sword_m.json");
  for(const [action,sequence] of Object.entries(bare.actions)){
    assert.deepEqual(sword.actions[action],sequence,action);
  }
  for(const atlas of [bare,sword]){
    const png=readFileSync(new URL("parts/"+atlas.image,root));
    const width=png.readUInt32BE(16),height=png.readUInt32BE(20);
    for(const [x,y,w,h] of atlas.frames){
      assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=width&&y+h<=height);
    }
    for(const [action,{dirs,delay}] of Object.entries(atlas.actions)){
      assert.equal(dirs.length,8,action);
      assert.ok(delay>0);
      for(const dir of dirs){
        assert.ok(dir.length>0&&dir.length===dirs[0].length,action);
        for(const [frame] of dir)assert.ok(atlas.frames[frame],action);
      }
    }
  }
});


test("paw movement allowance matches native nominal movement and clamps extreme speed",()=>{
  const main=readFileSync(new URL("../build/main-B5fPZH1M.js",root),"utf8");
  const native=readFileSync(new URL("../build/soul_linker-JI7_ZzFw.js",root),"utf8");
  const multiplier=main.match(/([\w$]+) as pm,/)[1];
  const symbol=native.match(new RegExp("([\\w$]+) as "+multiplier+","))[1];
  const worldScale=Number(native.match(new RegExp("(?<![\\w$])"+symbol+"=([0-9.]+),"))[1]);
  const expression=main.match(/const g=(this\.classDef\.speed\*pm[^;]+?),y=this\.player,moveDistance=/)[1];
  const nominal=runInNewContext("(function(){return "+expression+"})",{pm:worldScale});
  for(const [mult,values,punk,hidden] of [
    [1,{},false,false],[1.08,{},false,false],[1.13,{speed:.2},false,false],
    [1.08,{slow:.25},false,false],[1,{speed:.1},true,false],
    [1,{},false,true],[1,{advancedChase:1},false,true],[2,{},false,false],
  ]){
    const game={classDef:{speed:150},stats:{speedMult:mult,ext:{punkSpeed:.15}},time:0,
      buffValue:key=>values[key]??0,punkUntil:punk?1:0,hiddenUntil:hidden?1:0};
    const expected=Math.min(65,Math.max(30,nominal.call(game)*.2*1.15));
    assert.ok(Math.abs(chronoPawTravelLimit(game)-expected)<1e-8);
  }
  assert.equal(chronoPawTravelLimit({classDef:{},stats:{}}),30);
});

test("paw retains original target through normal high-speed retreat but not a long displacement",()=>{
  const cases=[
    {speedMult:1,retreat:39,hit:true},
    {speedMult:1.08,retreat:32.4,hit:true},
    {speedMult:1.08,retreat:42.12,hit:true},
    {speedMult:1.13,retreat:44.07,hit:true},
    {speedMult:1.5,retreat:58.5,hit:true},
    {speedMult:2,retreat:65,hit:true},
    {speedMult:2,retreat:65.01,hit:false},
    {speedMult:1.08,retreat:55,hit:false},
    {speedMult:1.08,retreat:42.12,blocked:true,hit:false},
    {speedMult:1.08,retreat:42.12,fled:true,hit:false},
    {speedMult:1.08,retreat:42.12,dead:true,hit:false},
    {speedMult:1,retreat:50,buffStart:.3,buffEnd:0,hit:true},
    {speedMult:1,retreat:50,buffStart:0,buffEnd:.3,hit:true},
  ];
  for(const c of cases){
    const {game,enemies,hits,paw,advance}=setup();
    game.classDef.speed=150;
    game.stats={speedMult:c.speedMult};
    let speed=c.buffStart??0;
    game.buffValue=key=>key==="speed"?speed:0;
    const target=enemy(59,0);
    enemies.push(target,enemy(60,0));
    assert.ok(paw.fire(game));
    game.player.x=-c.retreat;
    if(c.buffEnd!==undefined)speed=c.buffEnd;
    if(c.blocked)game.walk={lineClear:x=>x===0};
    if(c.fled)target.x=61;
    if(c.dead)target.dead=true;
    advance(.21);
    assert.deepEqual(hits.map(h=>h.target),c.hit?[target]:[],JSON.stringify(c));
  }
});

test("sword build spends all 50 points and gates each bonus on sword and equipped moon",()=>{
  const nodes=CHRONO_KEYS.filter(n=>n.branch===3||["tip","stride"].includes(n.key));
  const raw=Object.fromEntries(nodes.map(n=>[n.id,n.cap]));
  assert.equal(Object.values(raw).reduce((a,b)=>a+b),50);
  const ranks=chronoRanks(raw);
  for(const [type,moonOn,active] of [["검",true,true],["양손검",true,true],["검",false,false],["단검",true,false]]){
    for(const id of [CHRONO_PAW,CHRONO_SWEEP,CHRONO_MOON]){
      if(id===CHRONO_MOON&&!moonOn)continue;
      const {game,weapon,enemies,hits,advance}=full(type,ranks);
      if(!moonOn)game.weapons=game.weapons.filter(w=>w.id!==CHRONO_MOON);
      assert.equal(weapon(CHRONO_GUARD).finalCooldown(game),active?7:8);
      assert.equal(weapon(CHRONO_SWEEP).finalCooldown(game),active?3.4:4);
      enemies.push(enemy(40,0,{def:{boss:"mvp"}}),enemy(45,0));
      const skill=weapon(id);
      if(id===CHRONO_MOON&&!active){assert.equal(skill.fire(game),false);continue;}
      assert.ok(skill.fire(game));
      advance(1);
      const expected=id===CHRONO_PAW?36*(1.12+(active?.2:0)):(id===CHRONO_SWEEP?30.6:48.6)*(active?1.2:1);
      assert.ok(Math.abs(hits[0].damage-expected)<1e-8);
      assert.equal(hits.length,id===CHRONO_PAW?1:2);
      if(id===CHRONO_MOON)assert.ok(Math.abs(hits[1].damage-48.6)<1e-8);
    }
  }
});

test("guard accepts a lone visible boss at 70 and ignores blocked or dead bosses",()=>{
  const {game,weapon,enemies,buff}=full();
  const guard=weapon(CHRONO_GUARD);
  const boss=enemy(71,0,{def:{boss:"mini"}});
  enemies.push(boss);
  assert.equal(guard.fire(game),false);
  boss.x=70;
  game.walk={lineClear:()=>false};
  assert.equal(guard.fire(game),false);
  game.walk=null;
  boss.dead=true;
  assert.equal(guard.fire(game),false);
  boss.dead=false;
  assert.ok(guard.fire(game));
  assert.deepEqual(buff.chronoGuard,{val:.2,time:1});
});

test("sweep covers 88 units without hitting behind or beyond the arc",()=>{
  const {game,weapon,enemies,hits}=full();
  enemies.push(enemy(88,0),enemy(89,0),enemy(-1,0));
  assert.ok(weapon(CHRONO_SWEEP).fire(game));
  assert.deepEqual(hits.map(h=>h.target),[enemies[0]]);
});
