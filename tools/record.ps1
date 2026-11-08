<#
    逐帧录制巡览视频：启动无头 Chrome + CDP 逐帧 seek & 截图。
    需要先跑 tools\build.ps1 生成 docs\index.html。
    产物：frames.bin（连续 JPEG 流），再用 ffmpeg 编码成 mp4（见 README）。
#>
param(
  [int]$Frames = 200,
  [int]$Width = 1280,
  [int]$Height = 720,
  [int]$Quality = 92,
  [int]$Port = 9610,
  [string]$OutBin = "",
  [string]$Chrome = "C:\Program Files\Google\Chrome\Application\chrome.exe"
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
if ([string]::IsNullOrEmpty($OutBin)) { $OutBin = Join-Path $root "frames.bin" }
$page = Join-Path $root "docs\index.html"
if (-not (Test-Path $page)) { throw "找不到 docs\index.html，请先运行 tools\build.ps1" }

$prof = Join-Path $root ".cache\chrome_$Port"
if (Test-Path $prof) { Remove-Item -Recurse -Force $prof -ErrorAction SilentlyContinue }
if (Test-Path $OutBin) { Remove-Item $OutBin -Force }

$chromeArgs = @(
  "--headless=new", "--no-sandbox", "--disable-gpu-sandbox", "--allow-file-access-from-files",
  "--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader",
  "--hide-scrollbars", "--force-device-scale-factor=1",
  "--window-size=$Width,$Height", "--remote-debugging-port=$Port",
  "--user-data-dir=$prof", "--disable-dev-shm-usage",
  "--no-first-run", "--no-default-browser-check", "--disable-extensions",
  "--disable-background-networking", "--mute-audio", "about:blank"
)
$chromeProc = Start-Process -FilePath $Chrome -ArgumentList $chromeArgs -PassThru -WindowStyle Hidden

$cfg = @{ port = $Port; frames = $Frames; width = $Width; height = $Height; quality = $Quality; file = $page } | ConvertTo-Json -Depth 4
$cfgPath = Join-Path $root ".cache\capture_$Port.json"
[System.IO.File]::WriteAllText($cfgPath, $cfg, (New-Object System.Text.UTF8Encoding($false)))

$psi = New-Object System.Diagnostics.ProcessStartInfo
$psi.FileName = "node"
$psi.Arguments = '"' + (Join-Path $root "tools\capture.js") + '" "' + $cfgPath + '"'
$psi.RedirectStandardOutput = $true
$psi.RedirectStandardError = $true
$psi.UseShellExecute = $false
$psi.CreateNoWindow = $true
$proc = New-Object System.Diagnostics.Process
$proc.StartInfo = $psi
[void]$proc.Start()

$stream = [System.IO.File]::Open($OutBin, [System.IO.FileMode]::Create, [System.IO.FileAccess]::Write)
$count = 0
$sw = [System.Diagnostics.Stopwatch]::StartNew()
while ($null -ne ($line = $proc.StandardOutput.ReadLine())) {
  if ($line.Length -lt 100) { continue }
  $bytes = [System.Convert]::FromBase64String($line)
  $stream.Write($bytes, 0, $bytes.Length)
  $count++
  if ($count % 25 -eq 0) { Write-Host ("  captured $count / $Frames  " + [math]::Round($sw.Elapsed.TotalSeconds) + "s") }
}
$stream.Flush(); $stream.Close()
$null = $proc.WaitForExit(60000)

Stop-Process -Id $chromeProc.Id -Force -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 500
Remove-Item -Recurse -Force $prof -ErrorAction SilentlyContinue

Write-Host ("FRAMES: $count  ->  $OutBin  (" + [math]::Round((Get-Item $OutBin).Length / 1MB, 1) + " MB, " + [math]::Round($sw.Elapsed.TotalSeconds) + "s)")