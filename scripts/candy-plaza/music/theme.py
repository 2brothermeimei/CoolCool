"""甜蜜之地的午後 — the original theme of the Candy Kingdom plaza.

    git clone --depth 1 https://github.com/sgossner/VSCO-2-CE
    pip install numpy scipy soundfile pyloudnorm
    VSCO=VSCO-2-CE python3 scripts/candy-plaza/music/theme.py theme.wav [loudness]
    ffmpeg -i theme.wav -c:a libmp3lame -b:a 128k ro-survivors-frontend-2026-12-02/assets/bgm/candy_plaza.mp3

Chords, melodies and the arrangement are all in this file. The reverb tail
wraps round to the first bar, so the file loops without a gap.
"""
import sys, numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy.signal import fftconvolve, butter, sosfilt
import synth as S
from synth import SR, midi
rng = np.random.default_rng(20261227)
BPM = 108
# ---- harmony: one entry per bar, (bass, chord tones); "|" splits a bar 2+1 --
PCS = {"C":0,"Db":1,"D":2,"Eb":3,"E":4,"F":5,"Gb":6,"G":7,"Ab":8,"A":9,"Bb":10,"B":11}
Q = {"":(0,4,7),"6":(0,4,7,9),"maj7":(0,4,7,11),"add9":(0,4,7,14),"m":(0,3,7),"m7":(0,3,7,10),"m6":(0,3,7,9),"7":(0,4,7,10),"9sus":(0,5,10,14),"m9":(0,3,10,14),"maj9":(0,4,11,14),"13":(0,4,10,21)}
def chord(s):
    s, _, bass = s.partition("/")
    root = s[:2] if s[1:2]=="b" else s[:1]; q = Q[s[len(root):]]
    r = PCS[root]; return PCS[bass] if bass else r, [(r+i)%12 for i in q]
A1 = "F6 C/E Dm7 F/C Bb6 F/A Gm7 C7".split()
A2 = "F6 C/E Dm7 Cm7|F7 Bb6 Bbm6 F/C|C7 F6".split()
B1 = "Dbmaj7 Ab/C Bbm7 Ab6 Gbmaj7 Db/F Ebm7 Ab9sus|Ab7".split()
B2 = "Dbmaj7 Fm7 Gbmaj7 Gbm6 Db/Ab Bbm7 Gm7 C7".split()
C1 = "Fadd9 Bbmaj7/F Fadd9 Bbm6/F Am7 Dm7 Gm9 C13".split()
IN = "Fadd9 Bbmaj7/F Fadd9 C9sus".split()
OUT = "Bbmaj9 C/Bb Am7 Dm7 Gm9 C9sus Fadd9 C9sus".split()
FORM = [("intro",IN),("A",A1+A2),("A2",A1+A2),("B",B1+B2),("C",C1),("A3",A1+A2),("out",OUT)]
# ---- melodies: "note:beats", "-" is a rest ---------------------------------
def line(s): return [(None if t.split(":")[0]=="-" else [midi(q) for q in t.split(":")[0].split("+")], float(t.split(":")[1])) for t in s.split()]
MEL_A = line("""C5:1 A5:1.5 G5:.5  G5:1 E5:1 C5:1  D5:1 F5:1.5 E5:.5  C5:2 A4:.5 C5:.5
 Bb4:1 D5:1.5 F5:.5  A5:1 F5:1 C5:1  D5:1 Bb5:1 A5:.5 G5:.5  G5:2 -:1
 C5:1 A5:1.5 G5:.5  G5:1 C6:1 E5:1  F5:1 A5:1.5 G5:.5  Eb5:1 G5:1 A5:1
 Bb5:1.5 A5:.5 F5:1  Db5:1 F5:1 G5:1  A5:1 F5:.5 G5:.5 E5:1  F5:2 -:1""")
MEL_B = line("""F5:2 Ab5:1  Eb5:2 C5:1  Db5:2 F5:1  C5:2 Eb5:1  Bb4:1 Db5:1 F5:1  Ab5:2 F5:1  Gb5:1.5 F5:.5 Eb5:1  Db5:1 Eb5:1 C5:1
 F5:2 Ab5:1  C6:2 Ab5:1  Bb5:1.5 Ab5:.5 F5:1  A5:1 Gb5:1 Eb5:1  Ab5:1.5 F5:.5 Db5:1  F5:2 Db5:1  D5:1 F5:1 G5:1  Bb5:1 G5:1 E5:1""")
MEL_C = line("""-:1 C6:.5 A5:.5 G5:1  -:3  -:1 C6:.5 A5:.5 G5:1  -:1 Db6:.5 Bb5:.5 G5:1  E5:1 G5:1 C6:1  A5:2 F5:1  D5:1 F5:1 A5:1  A5:1 G5:1 E5:1""")
MEL_O = line("""D5:1 A5:1.5 G5:.5  G5:2 E5:1  C5:1 G5:1.5 E5:.5  F5:2 -:1  D5:1 F5:1 A5:1  G5:2 F5:1  -:1 C6:.5 A5:.5 G5:1  G5:2 -:1""")
CELLO = line("""A3:2 C4:1  G3:2 C4:1  A3:2 D4:1  A3:2 F4:1  D4:2 F4:1  C4:2 A3:1  Bb3:2 D4:1  E4:2 C4:1
 A3:2 C4:1  G3:2 C4:1  A3:2 D4:1  Bb3:2 A3:1  D4:2 Bb3:1  Db4:2 Bb3:1  C4:2 Bb3:1  A3:3""")
CELLO_B = line("""F3:3 Eb3:3 Db3:2 F3:1 Eb3:3 Bb3:2 Db4:1 Ab3:3 Gb3:2 Bb3:1 Ab3:3 F3:2 Ab3:1 C4:2 Ab3:1 Bb3:2 Gb3:1 A3:3 Ab3:2 F3:1 Db4:2 Bb3:1 Bb3:2 D4:1 E4:2 C4:1""")
# ---- time: a relaxed pulse with small breaths at phrase ends ----------------
bars = [(sec, i, c) for sec, cs in FORM for i, c in enumerate(cs)]
beat = 60/BPM; grid = [0.0]
for n,(sec,i,c) in enumerate(bars):
    last = i == len(dict(FORM)[sec])-1
    for b in range(3):
        k = 1 + (.03 if i%8==7 else 0)*(b+1)/2 + (.09*(b+1)/3 if last and sec in ("B","out") else 0) + (.04 if sec=="C" else 0)
        grid.append(grid[-1]+beat*k)
grid = np.array(grid); TOTAL = grid[-1]
at = lambda bar, b: np.interp(bar*3+b, np.arange(len(grid)), grid)
start = {}; n=0
for sec,cs in FORM: start[sec]=n; n+=len(cs)
# ---- instruments: pattern, gain dB, pan, reverb send ------------------------
INS = dict(
 harp=("Strings/Harp/*.wav",-10.5,-.28,.34), glock=("Percussion/Glock/*.wav",-18,.35,.5), marimba=("Percussion/Marimba/*.wav",-15,.3,.25),
 vln=("Strings/Violin Section/susVib/*_v1.wav",-12,-.35,.42), vla=("Strings/Viola Section/susvib/*_v1_*.wav",-22.5,.12,.42), vc=("Strings/Cello Section/susvib/*_v1_*.wav",-11.5,.3,.36),
 vlap=("Strings/Viola Section/pizz/*_v1_*.wav",-13.5,.2,.3), vlnp=("Strings/Violin Section/Pizz/*_v1_*.wav",-14,-.3,.32), cb=("Strings/Solo Contrabass/Pizz/*_v1_*.wav",-8,.05,.16),
 fl=("Woodwinds/Flute/susvib/*.wav",-9.5,.14,.4), cl=("Woodwinds/Clarinet/susLong/*_v2_*.wav",-7.5,-.12,.36), ob=("Woodwinds/Oboe/Vib/*_v1_*.wav",-13,.22,.4),
 horn=("Brass/F Horn/sus/*_v1_*.wav",-15,-.2,.48), box=(None,-3.5,-.06,.32))
smp = {k:S.Sampler(v[0]) for k,v in INS.items() if v[0]}
N = int(TOTAL*SR); LEN = N+6*SR
stems = {k:np.zeros((LEN,2)) for k in INS}; notes=[]
def play(ins, key, bar, b, dur, vel, attack=.003, release=.25, lead=0.0, loose=.007):
    t0, t1 = at(bar,b), at(bar,b+dur)
    v = float(np.clip(vel*rng.normal(1,.05),.05,1.2))
    y = S.music_box(key,v,rng) if ins=="box" else smp[ins].play(key,t1-t0,v,rng,attack,release)
    i = int((t0-lead+rng.normal(0,loose))*SR)
    if i < 0: i += N                                  # belongs to the end of the loop
    stems[ins][i:i+len(y)] += y[:LEN-i]; notes.append((ins,key,round(float(t0),3),round(float(t1-t0),3),round(v,2)))
def melody(ins, seq, sec, vel, octave=0, legato=1.03, **kw):
    b=0.0; keys=[k[0] for k,_ in seq if k]; lo,hi=min(keys),max(keys)
    for ks,d in seq:
        if ks:
            ph = (b/3)%8/8; arch = .88+.2*np.sin(np.pi*min(1,ph*1.15))
            v = vel*arch*(1+.1*((ks[0]-lo)/(hi-lo)-.5))*(1.04 if b%3==0 else 1)
            for k in ks: play(ins,k+12*octave,start[sec],b,d*legato,v,**kw)
        b+=d
WIND = dict(attack=.03,release=.16,lead=.02); BOW = dict(attack=.09,release=.45,lead=.05)
# voicings that move as little as possible
prev=[57,60,65]
def voice(pcs, lo=53, hi=69, n=3):
    global prev
    pcs = pcs if len(pcs)<=n else pcs[1:n+1]            # leave the root to the bass
    best=None
    import itertools
    opts=[[k for k in range(lo,hi+1) if k%12==p] for p in pcs]
    for c in itertools.product(*opts):
        c=sorted(c)
        if min(np.diff(c))<2: continue
        cost=sum(abs(a-b) for a,b in zip(c,prev))+.3*abs(np.mean(c)-61)
        if best is None or cost<best[0]: best=(cost,c)
    prev=best[1]; return best[1]
def low(pc, lo=29, hi=43): return min((k for k in range(lo,hi+1) if k%12==pc), key=lambda k:abs(k-36))
for n,(sec,i,c) in enumerate(bars):
    halves = c.split("|"); parts=[(halves[0],0,3 if len(halves)==1 else 2)]+([(halves[1],2,1)] if len(halves)==2 else [])
    for cs,b0,dur in parts:
        bass, pcs = chord(cs); v = voice(pcs); lb = low(bass); up=[k+12 for k in v]
        end = i==len(dict(FORM)[sec])-1
        if sec in ("intro","C","out"):
            full=[lb+12]+v+up; pat=[0,1,2,3,4,5] if i%2==0 else [0,2,3,4,5,6]        # the fountain
            for q,k in enumerate(pat[:int(dur*2)]): play("harp",full[k%len(full)],n,b0+q*.5,1.6,(.62 if q==0 else .42)*(1 if sec!="out" else .9),release=.9)
            if sec=="C" or i%2==0: play("cb",lb,n,b0,2,.5,release=.5)
            for k in v: play("vla",k,n,b0,dur*1.02,.30 if sec!="C" else .36,attack=.3,release=.9,lead=.12)
            if sec=="C":
                for q,k in enumerate(sorted(up)[::-1]):
                    if i%2: play("glock",k+24 if k+24<101 else k+12,n,1.5+q*.5,1,.3,release=1)
        else:
            play("cb",lb,n,b0,1.1,.78 if sec!="B" else .6,release=.35)
            if dur==3 and sec in ("A2","A3") and i%2: play("cb",low((bass+7)%12) if (bass+7)%12 in pcs else lb,n,2,.8,.4,release=.3)
            if sec=="A":
                for b in (1,2):
                    if b>=b0 and b<b0+dur:
                        for k in v: play("vlap",k,n,b,.6,.5 if b==1 else .4)
            elif sec in ("A2","A3"):
                full=[lb+12]+v+up
                for q in range(int(dur*2)):
                    if q%2 or q==0 or sec=="A3": play("harp",full[[0,1,3,2,4,3][q]],n,b0+q*.5,1.2,.44 if q else .56,release=.7)
                for b in (1,2):
                    if b>=b0 and b<b0+dur: [play("vlnp" if sec=="A3" else "vlap",k,n,b,.5,.34) for k in v[1:]]
                for k in v: play("vla",k,n,b0,dur*1.02,.38 if sec=="A2" else .48,attack=.18,release=.7,lead=.1)
            else:                                            # B: harp rolls and warm strings
                full=[lb+12]+v+[k+12 for k in v]
                for q,k in enumerate(full[:5] if i%2==0 else [full[0],full[2],full[3]]): play("harp",k,n,b0+q*.5,2,.46,release=1.1)
                for k in v: play("vla",k,n,b0,dur*1.02,.55,attack=.22,release=.8,lead=.12)
# ---- who sings where ---------------------------------------------------------
A,A2s,Bs,Cs,A3s,O = (start[k] for k in ("A","A2","B","C","A3","out"))
melody("box",MEL_A,"A",.82)
for bar,run in ((7,"E5 G5 Bb5 C6"),(15,"A5 C6 F6 -")):              # tiptoe answers
    for q,k in enumerate(run.split()):
        if k!="-": play("marimba",midi(k)-12,A+bar,1+q*.5,.6,.5); play("glock",midi(k)+12 if midi(k)<85 else midi(k),A+bar,1+q*.5,1,.3,release=1)
melody("fl",MEL_A,"A2",.74,**WIND)
k=0.0
for ks,d in MEL_A:                                                    # the box remembers the hop
    if ks and (k%12)<3 : play("box",ks[0],A2s,k,d,.34)
    k+=d
melody("vc",CELLO,"A2",.42,legato=1.04,**BOW)
for bar,run in ((7,"C5 E5 G5 Bb5"),(15,"F5 A5 C6 F6")):
    for q,k in enumerate(run.split()): play("vlnp",midi(k),A2s+bar,1+q*.5,.5,.5)
melody("cl",MEL_B[:24],"B",.8,octave=-1,**WIND)
half=0.0; first=[]; 
for ks,d in MEL_B:
    if half<24: first.append((ks,d))
    half+=d
second=MEL_B[len(first):]
b=24.0
for ks,d in second:
    for ins,v,o,kw in (("vln",.72,0,BOW),("ob",.42,0,WIND)):
        play(ins,ks[0]+12*o,Bs,b,d*1.03,v*(.9+.2*np.sin(np.pi*(b-24)/24)),**kw)
    b+=d
melody("vc",CELLO_B,"B",.55,legato=1.04,**BOW)
for bar,ks in ((8,("Ab3","F4")),(10,("Bb3","F4")),(12,("Ab3","Db4")),(15,("E4","Bb4"))):
    for k in ks: play("horn",midi(k),Bs+bar,0,2.9,.5,attack=.14,release=.7,lead=.05)
melody("box",MEL_C,"C",.66)
b=0.0
for ks,d in MEL_C:
    if ks and b>=12: play("fl",ks[0]-12,Cs,b,d*1.02,.34,**WIND)
    b+=d
melody("fl",MEL_A,"A3",.66,**WIND); melody("vln",MEL_A,"A3",.62,**BOW); melody("vc",CELLO,"A3",.62,legato=1.04,**BOW)
k=0.0
for ks,d in MEL_A:
    if ks and k%3==0: play("glock",ks[0]+12,A3s,k,1,.34,release=1.2)
    k+=d
for i,c in enumerate(A1+A2):                                           # music-box counter line on the off-beats
    bass,pcs=chord(c.split("|")[0]); hi=sorted(k for k in range(77,92) if k%12 in pcs)
    for q,b in enumerate((.5,1.5,2.5) if i%4!=3 else (.5,1,1.5,2,2.5)): play("box",hi[(i+q*2)%len(hi)],A3s+i,b,1,.27)
for bar,ks in ((4,("D4","F4")),(12,("Bb3","F4")),(13,("Bb3","Db4")),(15,("A3","C4"))):
    for q in ks: play("horn",midi(q),A3s+bar,0,2.9,.5,attack=.14,release=.7,lead=.05)
melody("cl",MEL_O[:12],"out",.52,octave=-1,**WIND)
b=0.0
for ks,d in MEL_O:
    if ks and b>=12: play("box",ks[0],O,b,d,.6)
    b+=d
for bar in (0,2): play("box",midi("C6")+(5 if bar==0 else 0),0+bar,1,1,.3); play("box",midi("A5"),0+bar,2,1,.26)
RIDE=[3.0,3.0,.8,.6,2.0,-.6,2.4]
# ---- mix --------------------------------------------------------------------
ir = S.hall(); dry=np.zeros((LEN,2)); wet=np.zeros((LEN,2)); level={}
HP = dict(cb=35,vc=60,harp=70,box=180,fl=220,glock=500)
for k,x in stems.items():
    _,g,pan,send = INS[k]; x=sosfilt(butter(2,HP.get(k,130),"high",fs=SR,output="sos"),x,axis=0)
    if k in ("vln","vla","ob"): x -= .3*sosfilt(butter(1,(2600,5200),"band",fs=SR,output="sos"),x,axis=0)
    m = x.mean(1,keepdims=True); th=(pan+1)*np.pi/4; y=(.55*m*np.array([[np.cos(th),np.sin(th)]])*1.414+.45*x*np.array([[min(1,1-pan),min(1,1+pan)]]))*10**(g/20)
    dry+=y; wet+=y*send; level[k]=float(np.sqrt((y**2).mean()))
rev = np.stack([fftconvolve(wet[:,c],ir[:,c]) for c in (0,1)],1)*.62
rev = sosfilt(butter(2,170,"high",fs=SR,output="sos"),rev,axis=0)
full = np.zeros((max(LEN,len(rev)),2)); full[:LEN]+=dry; full[:len(rev)]+=rev
out = full[:N].copy()
for s in range(N,len(full),N): out[:len(full[s:s+N])]+=full[s:s+N]     # tail flows into the next pass
out += .42*sosfilt(butter(1,3200,"high",fs=SR,output="sos"),out,axis=0)+.5*sosfilt(butter(1,8000,"high",fs=SR,output="sos"),out,axis=0)
ride=np.interp(np.arange(N)/SR,[at(start[k],0)+o for k in ("intro","A","A2","B","C","A3","out") for o in (0,2.5)]+[TOTAL],[r for a,b in zip(RIDE[-1:]+RIDE[:-1],RIDE) for r in (a,b)]+[RIDE[-1]]); out*=10**(ride[:,None]/20)
target=float(sys.argv[2]) if len(sys.argv)>2 else -14.5
meter=pyln.Meter(SR)
for _ in range(3):
    out*=10**((target-meter.integrated_loudness(out))/20)
    peak=np.abs(out).max(1); lim=.80; g=np.minimum(1,lim/np.maximum(peak,1e-9))
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    g=uniform_filter1d(minimum_filter1d(g,1200,mode="wrap"),1200,mode="wrap"); out*=g[:,None]
sf.write(sys.argv[1],out,SR,subtype="PCM_16")
print("%.1fs"%TOTAL,"LUFS %.1f"%meter.integrated_loudness(out),"peak %.2f"%np.abs(out).max(),"min gain %.2f"%g.min(),{k:round(20*np.log10(v+1e-9),1) for k,v in level.items()},{k:round(float(at(v,0)),1) for k,v in start.items()})
