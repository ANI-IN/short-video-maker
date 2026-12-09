import subprocess as sp
V=[0.5,4.0,6.2,14.2,19.0,25.6,32.2,35.8,49.4]; S=[4.0,6.2,14.2,19.0,25.6,32.2,35.8,44.0,49.2]; D=59.2
def ff(a): sp.run(['ffmpeg','-v','error','-y']+a,check=True)
a=[];f=''
for i in range(9): a+=['-i',f'../voice/c{i+1}.mp3']; m=int(V[i]*1000); f+=f'[{i}:a]aresample=48000,adelay={m}|{m}[v{i}];'
ff(a+['-filter_complex',f+''.join(f'[v{i}]' for i in range(9))+f'amix=inputs=9:normalize=0,apad=whole_dur={D},highpass=f=80,acompressor=threshold=-20dB:ratio=2.5:attack=5:release=120[o]','-map','[o]','-ac','2','vo.wav'])
a=[];f=''
for i,s in enumerate(S):
    a+=['-f','lavfi','-i','anoisesrc=d=1.1:c=pink:a=0.5']; m=int((s-0.55)*1000)
    f+=f'[{i}]highpass=f=500,lowpass=f=6000,afade=t=in:d=0.55:curve=qsin,afade=t=out:st=0.55:d=0.55:curve=qsin,volume=0.20,adelay={m}|{m}[w{i}];'
ff(a+['-filter_complex',f+''.join(f'[w{i}]' for i in range(len(S)))+f'amix=inputs={len(S)}:normalize=0,apad=whole_dur={D}[o]','-map','[o]','-ar','48000','-ac','2','whoosh.wav'])
ff(['-i','vo.wav','-i','music.wav','-i','whoosh.wav','-filter_complex',
 '[0]asplit=2[vo][sc];[1]volume=0.32[mu];[mu][sc]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=350[mud];[2]volume=0.9[w];[vo][mud][w]amix=inputs=3:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11,atrim=0:'+str(D)+'[m]','-map','[m]','-ar','48000','mix.wav'])
