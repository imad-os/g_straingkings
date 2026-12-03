import numpy as np, scipy.signal as sg, scipy.io.wavfile as wf, sys
SR=22050
def make(seed, bpf, whine, dur=6.0):
    rng=np.random.default_rng(seed); n=int(SR*(dur+0.6)); t=np.arange(n)/SR
    # blade slap: a sharp pulse each blade pass, band-limited noise and a low thump, the pass rate drifting a little
    ph=np.cumsum(2*np.pi*bpf*(1+0.012*np.sin(2*np.pi*0.23*t))/SR)
    env=np.power(np.clip(np.cos(ph/2),0,1),18)            # one pulse a cycle
    nz=rng.standard_normal(n)
    b,a=sg.butter(2,[150/(SR/2),1400/(SR/2)],'band'); slap=sg.lfilter(b,a,nz)*env
    b,a=sg.butter(2,90/(SR/2),'low'); thump=sg.lfilter(b,a,rng.standard_normal(n))*np.power(np.clip(np.cos(ph/2),0,1),6)*6
    # the rotor wash: low rumble
    b,a=sg.butter(2,[40/(SR/2),400/(SR/2)],'band'); wash=sg.lfilter(b,a,rng.standard_normal(n))*0.5
    # the tail rotor: a buzz ~5x the main rate
    tph=np.cumsum(2*np.pi*bpf*5.3/SR); tail=sg.lfilter(*sg.butter(2,[300/(SR/2),2200/(SR/2)],'band'),rng.standard_normal(n))*(0.55+0.45*np.sin(tph))*0.25
    # the turbine whine
    wh=(np.sin(2*np.pi*whine*t)+0.4*np.sin(2*np.pi*whine*1.51*t))*0.025
    b,a=sg.butter(2,[whine*0.8/(SR/2),whine*1.3/(SR/2)],'band'); wh+=sg.lfilter(b,a,rng.standard_normal(n))*0.06
    x=slap*1.0+thump+wash+tail+wh
    # a seamless loop: the last 0.6 s crossfaded onto the start
    L=int(SR*dur); f=int(SR*0.6); y=x[:L].copy(); w=np.linspace(0,1,f)
    y[:f]=x[:f]*w+x[L:L+f]*(1-w)
    y/=np.max(np.abs(y))*1.15
    return (y*32767).astype(np.int16)
for i,(s,b,w) in enumerate([(1,10.8,3150),(2,12.4,2900),(3,9.6,3400)]):
    wf.write(f'heli_{i}.wav',SR,make(s,b,w))
