param([Parameter(Mandatory)][ValidateSet('unity','jade')]$Kit,[switch]$UseProfile)
$ErrorActionPreference='Stop'
$s='tools/hiyuki-twin'
$d="work/hiyuki-twin/$Kit"
$py='D:/METAGRIT/.venvs/mocap/Scripts/python.exe'
function Invoke-SceneBuild([string]$Mode,[string]$View,[int]$Size=1920){
  node "$s/render.mjs" $Kit $Mode $View $Size > "$d/$Mode-$View.log"
  if($LASTEXITCODE){throw "$Mode $View failed"}
}
if(-not $UseProfile){
  Invoke-SceneBuild movie profile
  & $py -X utf8 "$s/review.py" $Kit
  if($LASTEXITCODE){throw 'review metrics'}
  Invoke-SceneBuild review profile 1440
}
$clock=Get-Content "$d/clock.json" -Raw | ConvertFrom-Json
$start=[int]$clock.source
$stop=$start+[int]$clock.length
$color=if($Kit -eq 'unity'){'0xffb3ef'}else{'0x92ffc0'}
Copy-Item C:/Windows/Fonts/segoeui.ttf "$d/ui.ttf"
try {
  $font="fontfile=$d/ui.ttf"
  $graph="[0:v]trim=start_frame=${start}:end_frame=${stop},setpts=PTS-STARTPTS[a];[1:v]scale=960:540[b];[a][b]hstack=shortest=1,pad=1920:620:0:68:color=0x0c1016,drawbox=x=958:y=68:w=4:h=540:c=0x0c1016:t=fill,drawtext=${font}:text='VIDEO GỐC':fontsize=25:fontcolor=white:x=36:y=18,drawtext=${font}:text='HIYUKI    /    $($clock.title)':fontsize=25:fontcolor=${color}:x=996:y=18,drawtext=${font}:start_number=${start}:text='F%{n}':fontsize=25:fontcolor=white:x=1796:y=18[out]"
  ffmpeg -hide_banner -loglevel error -y -i "work/hiyuki-katana-study/$Kit.mp4" -i "$d/profile.mp4" -filter_complex $graph -map '[out]' -map 1:a -c:a copy -c:v h264_nvenc -cq 16 -pix_fmt yuv420p -movflags +faststart "$d/compare.mp4"
  if($LASTEXITCODE){throw 'paired movie'}
} finally {Remove-Item -LiteralPath "$d/ui.ttf"}
Invoke-SceneBuild movie cinema
Invoke-SceneBuild movie side
ffmpeg -loglevel error -y -i "$d/cinema.mp4" -i "$d/audio/sfx.wav" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -movflags +faststart "$d/SFX.mp4"
if($LASTEXITCODE){throw 'mix'}
Invoke-SceneBuild perf profile
Invoke-SceneBuild ui cinema 1440
$frames=if($Kit -eq 'unity'){@(64,87,112,125,134,165,196,209,216,229,248,301)}else{@(339,385,424,471,500,652,729,784,807,828,853,975)}
$choose=($frames|ForEach-Object {"eq(n,$($_-$start))"}) -join '+'
foreach($view in 'cinema','compare'){
 $size=if($view -eq 'cinema'){'scale=480:270,tile=3x4'}else{'scale=608:196,tile=2x6'}
 ffmpeg -v error -y -i "$d/$view.mp4" -vf "select='$choose',$size" -frames:v 1 -q:v 2 "$d/$view.jpg"
 if($LASTEXITCODE){throw 'preview'}
}
Get-Content "$d/perf.json"
