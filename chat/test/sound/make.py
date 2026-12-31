# Собственные короткие звуки уведомлений. Чужих мелодий и заставок здесь нет.
import numpy as np, wave, subprocess, os
R=44100; f=lambda n:440*2**((n-69)/12); out=os.path.join(os.path.dirname(__file__),'../../android/app/src/main/res/raw')
def t(d): return np.arange(int(R*d))/R
def add(a,b,at): i=int(at*R); a[i:i+len(b)]+=b[:max(0,len(a)-i)]
def pulse(fr,d,duty=.25,dec=9,vib=0):
    x=t(d); fr=fr*(1+vib*np.sin(2*np.pi*7*x)*np.clip(x*6-.4,0,1)); p=np.cumsum(np.broadcast_to(fr,x.shape))/R%1
    e=np.floor(np.exp(-dec*x)*15)/15 # 16 ступеней громкости, как у старых звуковых чипов
    return np.where(p<duty,1.,-1.)*e*np.minimum(1,x*800)
def tri(fr,d,dec=6): x=t(d); p=(fr*x)%1; return np.round((4*abs(p-.5)-1)*7)/7*np.exp(-dec*x)
def echo(a,dl,g,n=3):
    b=a.copy()
    for k in range(1,n+1): i=int(dl*k*R); b[i:]+=a[:-i]*g**k
    return b
def low(a,c): # мягкий срез верхов
    F=np.fft.rfft(a); q=np.fft.rfftfreq(len(a),1/R); return np.fft.irfft(F/(1+(q/c)**4)**.5,len(a))
def save(n,a,g=.8):
    a=a/np.abs(a).max()*g; k=int(.03*R); a[-k:]*=np.linspace(1,0,k); w=wave.open(f'/tmp/w/{n}.wav','wb'); w.setparams((1,2,R,0,'NONE','')); w.writeframes((a*32767).astype('<i2').tobytes()); w.close()
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f'/tmp/w/{n}.wav','-c:a','libvorbis','-q:a','4',f'{out}/{n}.ogg'],check=True)
# 1. бит: быстрый перебор прямоугольной волной и треугольный бас
a=np.zeros(int(R*.75))
for i,n in enumerate([67,74,70,77,81]): add(a,pulse(f(n),.09 if i<4 else .4,.25,14 if i<4 else 7,.012 if i==4 else 0),i*.062)
add(a,tri(f(46),.2)*.8,0); add(a,tri(f(53),.35)*.8,.248); save('s_bit',low(a,9000),.7)
# 2. уровень: два голоса, шаг вверх с дрожанием
a=np.zeros(int(R*1.0))
for at,n,d in [(0,69,.1),(.11,73,.1),(.22,71,.1),(.33,78,.55)]: add(a,pulse(f(n),d,.5,6 if d>.2 else 12,.01 if d>.2 else 0)*.8,at); add(a,pulse(f(n-5),d,.125,7 if d>.2 else 12)*.5,at+.012)
add(a,tri(f(42),.5)*.7,.33); save('s_level',low(a,8000),.7)
# 3. диск: мягкий аккорд и стеклянный колокольчик, настроение приставок 90-х
a=np.zeros(int(R*2.0)); x=t(1.9)
for n in (50,57,64,66):
    s=sum(((f(n)*(1+d)*x)%1)*2-1 for d in (-.004,0,.005)); a[:len(x)]+=low(s,1100)*np.minimum(1,x/.22)*np.exp(-1.9*np.maximum(0,x-.25))*.33
for at,n in [(.16,78),(.34,85)]: y=t(1.3); add(a,np.sin(2*np.pi*f(n)*y+2.2*np.exp(-5*y)*np.sin(2*np.pi*f(n)*3.5*y))*np.exp(-3.4*y)*.6,at)
save('s_disc',echo(a,.13,.3),.75)
# 4. кристалл: две чистые ноты
a=np.zeros(int(R*1.3))
for at,n in [(0,76),(.13,83)]: y=t(1.1); add(a,(np.sin(2*np.pi*f(n)*y)+.35*np.sin(2*np.pi*f(n)*2.76*y)*np.exp(-9*y))*np.exp(-4.5*y)*np.minimum(1,y*500),at)
save('s_crystal',echo(a,.11,.28),.7)
# 5. монета: две звонкие ступени вверх и короткий металлический звон, для поступления NYM
a=np.zeros(int(R*1.1))
for at,n,d in [(0,83,.09),(.085,88,.75)]: add(a,pulse(f(n),d,.5,5 if d>.2 else 10)*.5,at)
for k,g in [(1,.6),(2.76,.35),(5.4,.2)]: y=t(.9); add(a,np.sin(2*np.pi*f(88)*k*y)*g*np.exp(-(5+3*k)*y)*np.minimum(1,y*700),.085)
save('s_coin',echo(low(a,11000),.09,.22),.75)
