"""Render the six original Voyager loops. Run once with numpy and FFmpeg installed."""
import subprocess, numpy as np
from pathlib import Path
ff='node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe'
sr=32000
for v,bpm in enumerate([84,68,109,74,90,118]):
 rng=np.random.default_rng(47+v)
 beat=60/bpm
 bars=24
 n=round((bars*4*beat+3)*sr)
 mix=np.zeros((n,2))
 def add(x,start,pan=.5):
  j=round(start*sr)
  if j>=n:return
  a=x[:n-j,None]*np.sqrt([1-pan,pan])
  mix[j:j+len(a)]+=a
 def note(pitch,when,length,amp,soft=False,pan=.5):
  t=np.arange(round(length*sr))/sr
  f=2*np.pi*440*2**((pitch-69)/12)
  a=t*f
  env=(1-np.exp(-t/(.28 if soft else .013)))*np.exp(-t*(1.7 if soft else 5)/length)*np.clip((length-t)/.31,0,1)
  y=np.sin(a+.16*np.sin(a*2)*np.exp(-4*t))+.24*np.sin(a*2.002)+.13*np.sin(a*3.005)
  add(y*env*amp,when,pan)
  if pitch>=60:
   add(y*env*amp*.26,when+beat*.75,1-pan)
   add(y*env*amp*.12,when+beat*1.5,pan)
 root=[45,41,42,48,43,39][v]
 chords=[(0,3,7,10),(-4,0,3,7),(3,7,10,14),(-2,2,5,10)]
 for i in range(bars):
  s=i*beat*4
  ch=[root+x for x in chords[(i+v)%4]]
  for k,p in enumerate(ch):
   note(p+12,s+k*.045,beat*6,.092,True,(k+1)/5)
  note(ch[0]-12,s,beat*4.35,.28,True)
  for j,k in enumerate(([0,2,3,1,2,1,3,2],[3,1,2,0,1,3,1,0],[2,1,0,3,1,0,2,0])[v%3]):
   if (j%2 and i<4) or (v in (1,3) and j%2) or rng.random()<.13:continue
   note(ch[k]+24+(12 if i%8 in (6,7) else 0),s+j*beat/2,2.2,.108 if j%2==0 else .055,False,rng.uniform(.23,.77))
  if 4<=i<22 and v not in (1,3):
   for j in range(8):
    t=np.arange(int(sr*.43))/sr
    if j%(2 if v in (2,5) else 4)==0:
     add(np.sin(2*np.pi*(49*t+3.2*(1-np.exp(-38*t))))*np.exp(-10*t)*.52,s+j*beat/2)
    noise=rng.normal(size=len(t))
    if j in (2,6):add(noise*np.exp(-20*t)*.07,s+j*beat/2)
    if j%2:add(np.diff(noise)*np.exp(-80*t[:-1])*.045,s+j*beat/2,.64)
 mix*=np.clip(np.arange(n)[::-1,None]/(sr*4),0,1)
 subprocess.run([ff,'-v','error','-y','-f','f32le','-ar',str(sr),'-ac','2','-i','-','-c:a','libvorbis','-q:a','4',f'assets/{v}.ogg'],input=np.tanh(mix*.94).astype('<f4').tobytes(),check=True)
subprocess.run([ff,'-v','error','-y','-i','assets/2.ogg','-filter_complex','[0:a]showwaves=s=854x480:mode=cline:colors=0xbb88ff|0x79baff:scale=sqrt:rate=30,format=yuv420p[v]','-map','[v]','-map','0:a','-t','42','-c:v','libvpx-vp9','-speed','6','-threads','4','-b:v','650k','-c:a','libopus','assets/pulse.webm'],check=True)
