param(
  [string]$OutputDir = "storage\backups"
)

$ErrorActionPreference = "Stop"

$pgDump = Get-Command pg_dump -ErrorAction SilentlyContinue
if (-not $pgDump) {
  $candidate = "C:\Program Files\PostgreSQL\16\bin\pg_dump.exe"
  if (Test-Path $candidate) {
    $pgDump = $candidate
  } else {
    throw "pg_dump.exe not found in PATH or C:\Program Files\PostgreSQL\16\bin"
  }
} else {
  $pgDump = $pgDump.Source
}

$envLine = Get-Content ".env" | Where-Object { $_ -match "^DATABASE_URL=" } | Select-Object -First 1
if (-not $envLine) {
  throw "DATABASE_URL not found in .env"
}

$rawUrl = $envLine.Substring("DATABASE_URL=".Length).Trim().Trim('"').Trim("'")
# Strip Prisma ?schema= query parameter not recognized by pg_dump URI parser
$cleanUrl = ($rawUrl -split "\?")[0]

New-Item -ItemType Directory -Force -Path $OutputDir | Out-Null
$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$outFile = Join-Path $OutputDir "ternak_akun_$timestamp.sql"

& $pgDump --dbname="$cleanUrl" --format=plain --no-owner --no-acl --file="$outFile"
if ($LASTEXITCODE -ne 0) {
  throw "pg_dump exited with code $LASTEXITCODE"
}

$info = Get-Item $outFile
Write-Output ("Backup succeeded: {0} ({1} bytes)" -f $info.FullName, $info.Length)
