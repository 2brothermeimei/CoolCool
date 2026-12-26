"""Small sampler for the plaza theme: CC0 VSCO 2 CE recordings plus a synthesised music box.

Set VSCO to a clone of https://github.com/sgossner/VSCO-2-CE (CC0 1.0).
"""
import glob, os, re
import numpy as np, soundfile as sf
from scipy.signal import fftconvolve, butter, sosfilt, resample_poly
SR = 44100
LIB = os.environ.get("VSCO", "VSCO-2-CE")
PC = {"C":0,"C#":1,"D":2,"D#":3,"E":4,"F":5,"F#":6,"G":7,"G#":8,"A":9,"A#":10,"B":11}
def midi(n):
    m = re.fullmatch(r"([A-G])([#b]?)(-?\d)", n)
    return PC[m[1]] + {"#":1,"b":-1,"":0}[m[2]] + 12*(int(m[3])+1)
def strength(x, f):
    """Harmonic energy of a candidate fundamental, penalised by its half-harmonics."""
    n = 1<<17; s = np.abs(np.fft.rfft(x*np.hanning(len(x)), n)); r = SR/n
    g = lambda q: s[max(1,int(q*.985/r)):int(q*1.015/r)+2].max() if q < SR/2.2 else 0
    a = sum(g(f*k)/k**.5 for k in range(1,6)); b = sum(g(f*(k+.5))/(k+1)**.5 for k in range(0,5))
    return a-.9*b
def tune(x, f):
    """Median of what the first partials say; low strings have an unreliable fundamental."""
    n = 1<<18; s = np.abs(np.fft.rfft(x*np.hanning(len(x)), n)); r = SR/n; got=[]
    for k in ((2,3,4,5,6) if f < 130 else (1,2,3)):
        lo,hi = int(f*k*.968/r),int(f*k*1.032/r)
        if hi < len(s):
            i=lo+int(s[lo:hi].argmax())
            if lo+3 < i < hi-3: got.append((i*r/k, s[i]))
    if not got: return f
    q=max(g[1] for g in got); v=[g[0] for g in got if g[1] > q*.08]
    return float(np.median(v))
class Sampler:
    def __init__(self, pattern, expect=0, trim_db=-34):
        self.notes = {}; files = []
        for p in sorted(glob.glob(os.path.join(LIB, pattern))):
            m = re.search(r"_([A-G]#?)(\d)(?=[_.])", os.path.basename(p))
            if not m: continue
            x, sr = sf.read(p, always_2d=True)
            if sr != SR: x = resample_poly(x, SR, sr, axis=0)
            if x.shape[1]==1: x = np.repeat(x,2,1)
            mono = x.mean(1); e = np.convolve(np.abs(mono), np.ones(220)/220, "same"); i = int(np.argmax(e > e.max()*10**(trim_db/20)))
            x = x[max(0,i-40):]; mono=mono[max(0,i-40):]
            files.append((PC[m[1]], int(m[2]), x, mono))
        votes = {o:0. for o in (0,1,2)}
        for pc,o,x,mono in files:
            seg = mono[2000:2000+min(len(mono)-2000, SR)]
            sc = {k: strength(seg, 440*2**((pc+12*(o+1+k)-69)/12)) for k in votes}
            t = max(sc.values())
            for k in votes: votes[k]+= sc[k]/abs(t)
        self.shift = max(votes, key=votes.get)
        for pc,o,x,mono in files:
            key = pc+12*(o+1+self.shift); seg = mono[2000:2000+min(len(mono)-2000,int(1.5*SR))]
            f = tune(seg, 440*2**((key-69)/12)); m_ = 69+12*np.log2(f/440)
            rms = np.sqrt((mono[:int(.6*SR)]**2).mean())
            self.notes.setdefault(key, []).append((m_, x/ (rms+1e-9)*.1))
        self.name = pattern
    def play(self, key, dur, vel, rng, attack=.003, release=.25):
        k = min(self.notes, key=lambda q: (abs(q-key), q)); m_, x = self.notes[k][rng.integers(len(self.notes[k]))]
        ratio = 2**((key-m_)/12); n = int(min(len(x)/ratio-2, (dur+release)*SR))
        pos = np.arange(n)*ratio; i = pos.astype(int); f = (pos-i)[:,None]
        y = x[i]*(1-f)+x[i+1]*f
        env = np.ones(n); a=int(attack*SR); env[:a]=np.sin(np.linspace(0,np.pi/2,a))**2
        r = min(int(release*SR), n); env[-r:] *= np.cos(np.linspace(0,np.pi/2,r))**2
        return y*env[:,None]*vel
def music_box(key, vel, rng, ring=1.0):
    """Tuned steel comb: strong fundamental, bell-like upper modes and a tiny pluck."""
    f = 440*2**((key-69)/12); d = np.clip(2.2*(523/f)**.45, .7, 3.2)*ring; n = int(d*2.2*SR); t = np.arange(n)/SR
    y = np.zeros(n)
    for q,a,k in ((1,1,1),(2.003,.16,.55),(3.01,.07,.35),(5.4,.12*vel**.5,.16),(8.93,.05*vel**.5,.07)):
        if f*q < 17000: y += a*np.exp(-t/(d*k*.42))*np.sin(2*np.pi*f*q*t+rng.uniform(0,.4))
    c = int(.006*SR); y[:c] += rng.normal(0,.05,c)*np.linspace(1,0,c)**2
    y[:44]*=np.linspace(0,1,44); y[-2000:]*=np.linspace(1,0,2000); w=.0006*SR
    L=y; R=np.roll(y,int(w)); return np.stack([L,R],1)*vel*.2
def hall(seconds=2.1, seed=3):
    r = np.random.default_rng(seed); n=int(seconds*SR); t=np.arange(n)/SR; out=np.zeros((n,2))
    for lo,hi,rt,g in ((90,350,1.5,.7),(350,1500,1.9,1),(1500,4500,1.5,.7),(4500,10000,.8,.32)):
        z = sosfilt(butter(2,(lo,hi),"band",fs=SR,output="sos"), r.normal(0,1,(n,2)),axis=0); out += z*np.exp(-6.9*t/rt)[:,None]*g
    pre=int(.024*SR); out=np.vstack([np.zeros((pre,2)),out*np.minimum(1,t/.03)[:,None]])
    for k in range(9): i=int(r.uniform(.009,.06)*SR); out[i,k%2]+=r.uniform(3,7)*(-1)**k*np.exp(-i/SR/.04)
    return out/np.sqrt((out**2).sum()/2)
