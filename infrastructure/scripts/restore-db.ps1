param(
  [Parameter(Mandatory=$true)]
  [string]$BackupFile,
  [string]$TargetDatabaseUrl = ""
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $BackupFile)) {
  throw "Backup file not found: $BackupFile"
}

$psql = Get-Command psql -ErrorAction SilentlyContinue
if (-not $psql) {
  $candidate = "C:\Program Files\PostgreSQL\16\bin\psql.exe"
  if (Test-Path $candidate) {
    $psql = $candidate
  } else {
    throw "psql.exe not found in PATH or C:\Program Files\PostgreSQL\16\bin"
  }
} else {
  $psql = $psql.Source
}

if ([string]::IsNullOrWhiteSpace($TargetDatabaseUrl)) {
  $envLine = Get-Content ".env" | Where-Object { $_ -match "^DATABASE_URL=" } | Select-Object -First 1
  if (-not $envLine) { throw "DATABASE_URL not found in .env" }
  $TargetDatabaseUrl = $envLine.Substring("DATABASE_URL=".Length).Trim().Trim('"').Trim("'")
}

$cleanUrl = ($TargetDatabaseUrl -split "\?")[0]
& $psql --dbname="$cleanUrl" -v ON_ERROR_STOP=1 --file="$BackupFile"
if ($LASTEXITCODE -ne 0) {
  throw "psql restore exited with code $LASTEXITCODE"
}

Write-Output ("Restore succeeded from: {0}" -f $BackupFile)
