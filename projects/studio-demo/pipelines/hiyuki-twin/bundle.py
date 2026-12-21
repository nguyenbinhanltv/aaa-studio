"""Verify final movies, cues, reports and archives; keep the source footage out of the handoff."""
from pathlib import Path
import csv, json, subprocess, wave, zipfile

base = Path('work/hiyuki-twin')
src = Path('projects/studio-demo/pipelines/hiyuki-twin')


def package(kit):
    folder=base/kit
    clock=json.loads((folder/'clock.json').read_text(encoding='utf8'))
    n=clock['length']
    cues=json.loads((folder/'audio/cues.json').read_text(encoding='utf8'))
    assert cues['style']['id']==1878365376
    assert all(t['frame']<t['last']<=t['through']+1 for t in cues['takes'])
    assert len(cues['fx'])==(36 if kit=='unity' else 45)
    for f in folder.glob('audio/*.wav'):
        with wave.open(str(f)) as w:
            assert w.getframerate()==48000 and w.getnframes()>0
            if f.stem in ['sfx','mix','kohaku']:
                assert w.getnchannels()==2 and w.getnframes()==800*n
    for name in ['profile','cinema','side','compare','SFX']:
        streams=json.loads(subprocess.check_output([
            'ffprobe','-v','error','-of','json','-show_entries',
            'stream=codec_name,width,height,nb_frames,duration,r_frame_rate',str(folder/(name+'.mp4'))
        ]))['streams']
        video,audio=streams
        assert video['codec_name']=='h264' and audio['codec_name']=='aac'
        assert video['width']==1920 and video['height']==(620 if name=='compare' else 1080)
        assert int(video['nb_frames'])==n and video['r_frame_rate']=='60/1'
        assert abs(float(audio['duration'])-n/60)<.002
    with (folder/'frames.csv').open() as file:
        assert [int(r['source']) for r in csv.DictReader(file)]==list(range(clock['source'],clock['source']+n))
    with (folder/'peaks.csv').open() as file:
        offsets=[int(r['delta']) for r in csv.DictReader(file)]
    assert len(offsets)==len(clock['windows']) and max(map(abs, offsets))<=2
    assert 'restart OK' in (folder/'playback.log').read_text()
    print(kit, n, 'frames,', len(cues['fx']), 'effects, offsets', offsets)
    assert 'controls OK' in (folder/'ui-cinema.log').read_text()
    assert (folder/'So-sanh.html').stat().st_size>(folder/'Hiyuki.html').stat().st_size
    assert 'max tip error' in (folder/'checks.txt').read_text()
    label='Hiyuki-Hong-Tinh' if kit=='unity' else 'Hiyuki-Ngoc-Liet'
    archive=base/(label+'.zip')
    with zipfile.ZipFile(archive,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=2) as z:
        def add(p,dest):
            z.write(p,label+'/'+str(dest),compress_type=zipfile.ZIP_STORED if p.suffix=='.mp4' else zipfile.ZIP_DEFLATED)
        for name in ['Hiyuki.glb','Kohaku.wav','Hiyuki.html','cinema.jpg','cinema.mp4','profile.mp4','side.mp4','SFX.mp4']:
            add(folder/name,name)
        for f in (folder/'audio').iterdir():
            add(f,Path('audio')/f.name)
        for name in ['clock.json','arc.json','motion.json','mouth.json','perf.json','metrics.json','checks.txt','frames.csv','peaks.csv','perf-profile.log','playback.log']:
            add(folder/name,Path('analysis')/name)
        add(src/'README.md','README.md')
        for f in src.iterdir():
            if f.is_file() and f.suffix in ['.py','.mjs','.ps1']:
                add(f,Path('source')/f)
        for f in Path('projects/studio-demo/content/effects/hiyuki-twin').glob('*.mjs'):
            add(f,Path('source')/f)
        for name in ['server.py','requirements.lock']:
            f=Path('pipelines/voice/aivis')/name
            add(f,Path('source')/f)
    with zipfile.ZipFile(archive) as z:
        assert z.testzip() is None
        print(archive,len(z.namelist()),archive.stat().st_size,'bytes')


if __name__=='__main__':
    for kit in ['unity','jade']:
        package(kit)
