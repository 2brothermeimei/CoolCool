/* ===== 音樂與音效：全部是你提供的音檔，放在 audio/ 資料夾 =====
   想換聲音：把 audio/ 裡的同名檔案換掉，或改下面的對照表。
   音量比例照你的 Audio_Events 設定：音效 0.66 : 音樂 0.455 */
const AUDIO_DIR='audio/', AUDIO_TAG='_20261227';
const BGM={file:'BGM/Christmas_8bit_Loop',ext:'.mp3',len:78,bpm:84,first:.327};   /* first：第一拍在第幾秒，糖果會跟著拍子跳 */
const SFX={
  click:'Controls/Menu_Click', select:'Controls/Candy_Select', swap:'Controls/Candy_Swap', no:'Controls/Swap_Reject', ready:'Controls/Ready_Hint',
  stripe:'Magic/Line_Clear', boom:'Magic/Bomb_Burst', fly:'Magic/Plane_Flight', moon:'Magic/Moon_Candy', skill:'Magic/Rabbit_Skill',
  win:'Level/Level_Clear', lost:'Level/Out_Of_Moves'
};
for(let k=1;k<=7;k++){SFX['pop'+k]='Match/Match_0'+k;SFX['land'+k]='Land/Land_0'+k}
const AU={ctx:null,miss:0,music:.7,sfx:.8,buf:{},last:{},src:null,t0:0,depth:1};
{
/* 開頁面就先下載、解碼；真正出聲要等玩家第一次點擊 */
AU.load=async function(){
  const O=window.OfflineAudioContext||window.webkitOfflineAudioContext; if(!O)return;
  const get=async(name,path,again)=>{try{const r=await fetch(AUDIO_DIR+path);if(!r.ok)throw r.status;const b=await r.arrayBuffer();AU.buf[name]=await new Promise((ok,no)=>new O(2,1,44100).decodeAudioData(b,ok,no))}catch(e){if(!again)return get(name,path,1);AU.miss++;console.warn('音檔讀取失敗',path,e)}};
  await Promise.all(Object.entries(SFX).map(([k,f])=>get(k,'SFX/'+f+AUDIO_TAG+'.wav')));
  await get('bgm',BGM.file+AUDIO_TAG+BGM.ext);
};
AU.build=function(ctx){
  AU.ctx=ctx;const lim=ctx.createDynamicsCompressor();lim.threshold.value=-5;lim.ratio.value=12;lim.attack.value=.003;lim.release.value=.12;lim.connect(ctx.destination);
  AU.mBus=ctx.createGain();AU.sBus=ctx.createGain();AU.mBus.gain.value=0;AU.mBus.connect(lim);AU.sBus.connect(lim);AU.level();
};
const mVol=()=>AU.music/.7*.455*1.5, sVol=()=>AU.sfx/.8*.66*1.5;
AU.level=()=>{if(!AU.ctx)return;const t=AU.ctx.currentTime;AU.mBus.gain.cancelScheduledValues(t);AU.mBus.gain.setTargetAtTime(mVol(),t,.08);AU.sBus.gain.setTargetAtTime(sVol(),t,.02)};
AU.start=function(){
  if(!AU.ctx){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;try{AU.build(new C())}catch(e){return}}
  if(AU.ctx.state!=='running')AU.ctx.resume().catch(()=>{});
};
/* 配樂載入完成、而且瀏覽器允許出聲時才開始，之後無縫循環 */
AU.pump=function(){
  const c=AU.ctx;if(!c||c.state!=='running'||AU.src||!AU.buf.bgm)return;
  const s=AU.src=c.createBufferSource();s.buffer=AU.buf.bgm;s.loop=true;s.loopStart=0;s.loopEnd=Math.min(BGM.len,s.buffer.duration);s.connect(AU.mBus);AU.t0=c.currentTime+.05;s.start(AU.t0);
};
/* 目前第幾拍，讓畫面跟著音樂動 */
AU.beat=()=>{const c=AU.ctx;if(!c||!AU.src||!AU.music)return null;const t=c.currentTime-AU.t0,n=Math.floor(t/BGM.len),per=Math.round(BGM.len*BGM.bpm/60);return Math.max(0,n*per+Math.floor((t-n*BGM.len-BGM.first)*BGM.bpm/60))};
/* 過關、失敗時把配樂壓低一下 */
const hush=sec=>{const c=AU.ctx;if(!c)return;const g=AU.mBus.gain,t=c.currentTime;g.cancelScheduledValues(t);g.setTargetAtTime(mVol()*.25,t,.05);g.setTargetAtTime(mVol(),t+sec,.3)};
/* gap：同一個聲音多久內不重複，避免一次爆一堆時糊在一起 */
const play=AU.play=(name,{rate=1,gain=1,gap=45}={})=>{
  const c=AU.ctx,b=AU.buf[name];if(!c||!b||!AU.sfx)return;const now=c.currentTime*1000,k=name.replace(/\d$/,'');if(now-(AU.last[k]??-1e9)<gap)return;AU.last[k]=now;
  const s=c.createBufferSource(),g=c.createGain();s.buffer=b;s.playbackRate.value=rate;g.gain.value=gain;s.connect(g);g.connect(AU.sBus);s.start();
};
const step=n=>Math.max(1,Math.min(7,n|0));
AU.fx={
  click:()=>play('click'),
  touch:()=>play('select'),                                             /* 選取糖果 */
  poke:()=>play('select',{rate:.92+Math.random()*.3,gap:60}),           /* 戳封面的果凍、戳兔兔 */
  swap:()=>play('swap'),                                                /* 糖果交換 */
  bad:()=>play('no'),                                                   /* 交換彈回 */
  match:(t,casc)=>{AU.depth=step(casc);play('pop'+AU.depth)},           /* 普通消除、2 到 7 連消 */
  land:()=>play('land'+AU.depth,{gain:1.5,gap:55}),                     /* 糖果落地，跟著連消段數變高 */
  make:()=>play('ready',{gap:90}),                                      /* 做出特殊球、提示 */
  full:()=>play('ready',{gap:90}),                                      /* 兔兔能量集滿 */
  star:k=>play('ready',{rate:.9+.1*(k||0)}),                            /* 星星、連續生成特殊球 */
  line:()=>play('stripe',{gap:60}),                                     /* 直線、橫線消除 */
  bomb:()=>play('boom',{gap:80}),                                       /* 炸彈爆開 */
  plane:()=>play('fly',{gap:120}),                                      /* 紙飛機出發 */
  moon:()=>play('moon',{gap:120}),                                      /* 月光夢境糖 */
  item:()=>play('skill',{gap:120}),                                     /* 兔兔技能與道具 */
  ice:()=>play('select',{rate:1.7,gain:.9}),                            /* 融冰：借用選取音，調高 */
  rip:()=>play('swap',{rate:1.5}),                                      /* 解開縫線：借用交換音，調高 */
  get:()=>play('select',{rate:1.35,gain:.45}),                          /* 收集到目標糖果 */
  win:()=>{hush(1.1);play('win')},
  lose:()=>{hush(.8);play('lost')}
};
}
