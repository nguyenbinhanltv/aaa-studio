"""Check the synchronized masters, then make one offline archive per move."""
import csv
import json
import subprocess
import wave
import zipfile
from pathlib import Path

root = Path('work/hiyuki-twin')
tools = Path('projects/studio-demo/pipelines/hiyuki-twin')
effects = Path('projects/studio-demo/content/effects/hiyuki-twin')


def inspect(path, length, height=1080):
    streams = json.loads(subprocess.check_output([
        'ffprobe', '-v', 'error', '-show_streams', '-of', 'json', str(path)]))['streams']
    video, audio = streams
    assert (video['width'], video['height'], video['r_frame_rate']) == (1920, height, '60/1'), path
    assert int(video['nb_frames']) == length and video['codec_name'] == 'h264', path
    assert audio['codec_name'] == 'aac' and int(audio['sample_rate']) == 48000, path
    assert abs(float(audio['duration']) - length/60) < 1/60, path


def read(path):
    return json.loads(path.read_text(encoding='utf8'))


def check(name, title, length, chapters, count, effect):
    folder = root/name
    score = read(folder/'clock.json')
    assert score['length'] == length and len(score['clips']) == chapters+1
    assert len(read(folder/'arc.json')) == length+1
    step = 2 if name == 'moon' else 1
    with (folder/'frames.csv').open() as f:
        assert [(int(row['source']),int(row['local'])) for row in csv.DictReader(f)] == [
            (i//step,i) for i in range(length)]
    with (folder/'peaks.csv').open() as f:
        offsets = [abs(int(row['delta60'])) for row in csv.DictReader(f)]
    assert len(offsets) == len(score['windows']) and max(offsets) <= 3
    assert (folder/'checks.txt').read_text().count('max tip error') == chapters
    assert (folder/'playback.log').read_text().count('reverse OK') == 3
    for label in ['ui','review']:
        assert 'controls OK' in (folder/(label+'.log')).read_text()
    for label in ['profile','cinema','compare']:
        inspect(folder/(label+'.mp4'), length, 540 if label=='compare' else 1080)
    cues = read(folder/'audio/cues.json')
    assert len(cues['fx']) == count and len(cues['takes']) == 3
    assert all(0 <= cue['sample'] < length*800 for cue in cues['fx'])
    assert cues['style'] == dict(id=16,credit='VOICEVOX:九州そら')
    assert all(line['speaker'] == 16 for line in cues['takes'])
    assert len(read(folder/'mouth.json')) == length
    for player in ['Hiyuki.html','So-sanh.html']:
        assert 'VOICEVOX:九州そら'.encode() in (folder/player).read_bytes()
    # The decoded cinema mix must line up with the approved Sora mix.
    import array
    with wave.open(str(folder/'audio/mix.wav')) as stream:
        master = array.array('h', stream.readframes(length*800))
    preview = array.array('h', subprocess.check_output([
        'ffmpeg','-v','error','-i',str(folder/'cinema.mp4'),'-map','0:a','-f','s16le','-']))
    assert len(preview) >= len(master)
    assert sum((a-b)**2 for a,b in zip(master,preview)) < .04*sum(a*a for a in master)
    for label in ['audio/sfx','audio/mix','audio/voice']:
        with wave.open(str(folder/(label+'.wav'))) as track:
            assert (track.getframerate(),track.getnchannels(),track.getnframes()) == (48000,2,length*800)
    dest = root/f'Hiyuki-{title}.zip'
    with zipfile.ZipFile(dest,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=2) as z:
        z.write('projects/studio-demo/pipelines/hiyuki-twin/README.md', 'README.md')
        revision = folder/'revision.csv'
        if revision.exists() and revision.stat().st_mtime >= (folder/'frames.csv').stat().st_mtime:
            z.write(revision,revision.name)
        for item in ['Hiyuki.glb','Hiyuki.html','profile.mp4','cinema.mp4','checks.txt','playback.log',
                     'frames.csv','peaks.csv','clock.json','arc.json','motion.json',
                     'mouth.json']:
            z.write(folder/item,item)
        for item in ['cues.json','line-1.wav','line-2.wav','line-3.wav','mix.wav','sfx.wav','voice.wav']:
            z.write(folder/'audio'/item, 'audio/'+item)
        for module in ['choreo','curve','effects','brush',name,effect]:
            source = (tools if module in ('choreo', name) else effects)/(module+'.mjs')
            z.write(source,'source/'+module+'.mjs')
        for script in ['score','slash_foley','slash_pose','compare']:
            z.write(tools/(script+'.py'),'source/'+script+'.py')
        z.write('pipelines/voice/voicevox/sora.py','source/sora.py')
    with zipfile.ZipFile(dest) as z:
        assert z.testzip() is None
    print(title,length,chapters,count,offsets,round(dest.stat().st_size/1e6,2),'MB')


if __name__ == '__main__':
    inputs = ['ffmpeg','-v','error','-y']
    for filename in ['cinema.mp4','audio/mix.wav']:
        for name in ['violet','moon','star']:
            inputs.extend(['-i',str(root/name/filename)])
    movie = root/'Hiyuki-Three-Slashes.mp4'
    subprocess.run(inputs + [
        '-filter_complex','[0:v][3:a][1:v][4:a][2:v][5:a]concat=n=3:v=1:a=1[v][a]',
        '-map','[v]','-map','[a]','-c:v','h264_nvenc','-cq','16','-pix_fmt','yuv420p',
        '-c:a','aac','-b:a','256k','-metadata','artist=VOICEVOX:九州そら',
        '-movflags','+faststart',str(movie)],check=True)
    inspect(movie,950)
    check('violet','Tu-Doan',360,12,21,'void')
    check('moon','Hong-Nguyet',250,10,10,'crescent')
    check('star','Tinh-Lien',340,13,26,'constellation')
