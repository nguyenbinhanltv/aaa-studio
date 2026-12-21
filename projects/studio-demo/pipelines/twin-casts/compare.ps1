param([string]$References = "$HOME/Downloads")
$ErrorActionPreference = 'Stop'
foreach ($n in 'crystal-prism-slash','crimson-starburst-leap') {
  $p = Join-Path $References "$n.mp4"
  $out = "$PSScriptRoot/../../../../work/twin-casts/$n"
  ffmpeg -v error -y -i $p -i "$out.wav" -map 0:v:0 -map 1:a:0 -map 0:a:0 -c:v copy -c:a:0 aac -b:a:0 256k -c:a:1 copy -disposition:a:0 default -disposition:a:1 0 -metadata:s:a:0 "handler_name=New SFX" -metadata:s:a:1 "handler_name=Original mix" -movflags +faststart "$out-1to1.mp4"
  if ($LASTEXITCODE) { throw "Mux failed for $n" }
  $hash = ffmpeg -v error -i $p -map 0:v:0 -c copy -f hash -
  $copy = ffmpeg -v error -i "$out-1to1.mp4" -map 0:v:0 -c copy -f hash -
  if (!$hash -or $hash -ne $copy) { throw "Source mismatch for $n" }
  Write-Output "$n video verified $hash"
  ffmpeg -v error -y -i $p -i "$out-3D.mp4" -filter_complex "[0:v]scale=800:450[l];[1:v]scale=800:450[r];[l][r]hstack=2[v]" -map "[v]" -map 1:a:0 -c:v libx264 -preset veryfast -crf 16 -pix_fmt yuv420p -c:a copy -movflags +faststart "$out-compare.mp4"
  if ($LASTEXITCODE) { throw "Comparison failed for $n" }
}
