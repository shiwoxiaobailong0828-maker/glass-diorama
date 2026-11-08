<#
    把 src/ 打包成一个完全自包含的单文件 HTML（three.js 内联，离线可用）。
    用法： powershell -ExecutionPolicy Bypass -File tools\build.ps1
    产物： docs\index.html
#>
param(
  [string]$ThreeVersion = "0.169.0",
  [string]$OutFile = ""
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
if ([string]::IsNullOrEmpty($OutFile)) { $OutFile = Join-Path $root "docs\index.html" }

$srcDir    = Join-Path $root "src"
$vendorDir = Join-Path $srcDir "vendor"
$cacheDir  = Join-Path $root ".cache"
New-Item -ItemType Directory -Force -Path $vendorDir | Out-Null
New-Item -ItemType Directory -Force -Path $cacheDir  | Out-Null
New-Item -ItemType Directory -Force -Path (Split-Path -Parent $OutFile) | Out-Null

$nl   = [char]10
$corePath  = Join-Path $vendorDir "three.iife.js"
$orbitPath = Join-Path $vendorDir "orbit-controls.js"

function Get-Source([string]$rel, [string]$dest) {
  if (Test-Path $dest) { return }
  $url = "https://cdn.jsdelivr.net/npm/three@$ThreeVersion/$rel"
  Write-Host "download  $rel"
  $raw = Join-Path $cacheDir ((Split-Path -Leaf $rel))
  Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 90 -OutFile $raw
  return $raw
}

# ---------- three 核心：module -> IIFE 全局 ----------
if (-not (Test-Path $corePath)) {
  $raw = Get-Source "build/three.module.js" (Join-Path $cacheDir "three.module.js")
  $text = [System.IO.File]::ReadAllText($raw, [System.Text.Encoding]::UTF8)
  $idx = $text.IndexOf("export {")
  if ($idx -lt 0) { throw "three.module.js 结构不符合预期" }
  $body = $text.Substring(0, $idx)
  $tail = $text.Substring($idx)
  $tail = $tail -replace '^\s*export\s*\{', ''
  $tail = $tail -replace '\}\s*;?\s*$', ''
  $names = ($tail -split ',') | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne '' }
  $sb = New-Object System.Text.StringBuilder
  [void]$sb.Append("const THREE = (function(){")
  [void]$sb.Append($body)
  [void]$sb.Append("return { " + ($names -join ", ") + " };")
  [void]$sb.Append("})();")
  [void]$sb.Append("globalThis.THREE = THREE;")
  [System.IO.File]::WriteAllText($corePath, $sb.ToString(), (New-Object System.Text.UTF8Encoding($false)))
  Write-Host ("three bundled: " + $names.Count + " exports")
}

# ---------- OrbitControls：剥掉 import/export，改成读全局 ----------
if (-not (Test-Path $orbitPath)) {
  $raw = Get-Source "examples/jsm/controls/OrbitControls.js" (Join-Path $cacheDir "OrbitControls.js")
  $text = [System.IO.File]::ReadAllText($raw, [System.Text.Encoding]::UTF8)
  $m = [regex]::Match($text, '(?s)import\s*\{([^}]*)\}\s*from\s*''three'';')
  if (-not $m.Success) { throw "OrbitControls 的 import 语句没有找到" }
  $imported = ($m.Groups[1].Value -split ',') | ForEach-Object { ($_ -split '\s+as\s+')[-1].Trim() } | Where-Object { $_ -ne '' }
  $text = $text.Substring(0, $m.Index) + ('const { ' + ($imported -join ', ') + ' } = globalThis.THREE;') + $text.Substring($m.Index + $m.Length)
  $text = [regex]::Replace($text, '(?m)^export\s*\{\s*([A-Za-z0-9_]+)\s*\}\s*;\s*$', 'globalThis.$1 = $1;')
  $text = "(function(){" + $nl + $text + $nl + "})();"
  [System.IO.File]::WriteAllText($orbitPath, $text, (New-Object System.Text.UTF8Encoding($false)))
  Write-Host "OrbitControls bundled"
}

# ---------- 拼装 ----------
$shell = [System.IO.File]::ReadAllText((Join-Path $srcDir "shell.html"), [System.Text.Encoding]::UTF8)
$core  = [System.IO.File]::ReadAllText($corePath,  [System.Text.Encoding]::UTF8)
$orbit = [System.IO.File]::ReadAllText($orbitPath, [System.Text.Encoding]::UTF8)
$app   = [System.IO.File]::ReadAllText((Join-Path $srcDir "app.js"), [System.Text.Encoding]::UTF8)

$html = $shell.Replace('<!--SCRIPT_CORE-->',  '<script>' + $nl + $core  + $nl + '</script>')
$html = $html.Replace('<!--SCRIPT_ORBIT-->', '<script>' + $nl + $orbit + $nl + '</script>')
$html = $html.Replace('<!--SCRIPT_APP-->',   '<script>' + $nl + $app   + $nl + '</script>')

[System.IO.File]::WriteAllText($OutFile, $html, (New-Object System.Text.UTF8Encoding($false)))
Write-Host ("built: " + $OutFile + "  (" + [math]::Round((Get-Item $OutFile).Length / 1MB, 2) + " MB)")