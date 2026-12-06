# Points apps\web\.env.local at Supabase prod (read-only anon key) using SUPABASE_PROD_URL and SUPABASE_PROD_ANON_KEY from .env.
# Never prints any URL or key to the screen. Run it yourself:
#   powershell -File .\scripts\use-prod-web.ps1

$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$rootEnv = Join-Path $root ".env"
$webEnv = Join-Path $root "apps\web\.env.local"

if (-not (Test-Path $rootEnv)) {
  Write-Host "Missing .env at repository root; nothing was changed."
  exit 1
}

function Read-EnvValue([string]$path, [string]$name) {
  $line = (Get-Content -Path $path) | Where-Object { $_ -match "^\s*$name=" } | Select-Object -First 1
  if (-not $line) { return $null }
  $val = ($line -replace "^\s*$name=", "").Trim()
  if (($val.StartsWith('"') -and $val.EndsWith('"')) -or ($val.StartsWith("'") -and $val.EndsWith("'"))) {
    $val = $val.Substring(1, $val.Length - 2)
  }
  return $val
}

$prodUrl = Read-EnvValue $rootEnv "SUPABASE_PROD_URL"
$prodAnon = Read-EnvValue $rootEnv "SUPABASE_PROD_ANON_KEY"

if (-not $prodUrl -or -not $prodAnon) {
  Write-Host "SUPABASE_PROD_URL and SUPABASE_PROD_ANON_KEY must be set in .env first; nothing was changed."
  exit 1
}

$lines = if (Test-Path $webEnv) { @(Get-Content -Path $webEnv) } else { @() }

function Set-EnvLine([string[]]$arr, [string]$name, [string]$value) {
  $updated = $false
  $out = @()
  foreach ($item in $arr) {
    if ($item -match "^\s*$name=") {
      if (-not $updated) {
        $out += "$name=$value"
        $updated = $true
      }
    } else {
      $out += $item
    }
  }
  if (-not $updated) {
    $out += "$name=$value"
  }
  return $out
}

$lines = Set-EnvLine $lines "NEXT_PUBLIC_SUPABASE_URL" $prodUrl
$lines = Set-EnvLine $lines "NEXT_PUBLIC_SUPABASE_ANON_KEY" $prodAnon

[System.IO.File]::WriteAllLines($webEnv, $lines, [System.Text.UTF8Encoding]::new($false))
Write-Host "Updated apps\web\.env.local to use Supabase prod (values were not printed)."
