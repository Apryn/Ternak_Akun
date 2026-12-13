# Verify native Windows infrastructure services (PostgreSQL 16 & Memurai)
Write-Host "Checking native Windows services for TERNAK AKUN..." -ForegroundColor Cyan

$pgServices = Get-Service -Name "*postgres*" -ErrorAction SilentlyContinue
$memuraiServices = Get-Service -Name "*memurai*", "*redis*" -ErrorAction SilentlyContinue

Write-Host "`nPostgreSQL Service:" -ForegroundColor Yellow
if ($pgServices) {
  $pgServices | Format-Table Name, Status, DisplayName -AutoSize
} else {
  Write-Host "  Not installed. Install via: winget install -e --id PostgreSQL.PostgreSQL.16" -ForegroundColor Red
}

Write-Host "Redis-Compatible Service (Memurai):" -ForegroundColor Yellow
if ($memuraiServices) {
  $memuraiServices | Format-Table Name, Status, DisplayName -AutoSize
} else {
  Write-Host "  Not installed. Install via: winget install -e --id Memurai.MemuraiDeveloper" -ForegroundColor Red
}

Write-Host "Listening Ports (5432 & 6379):" -ForegroundColor Yellow
netstat -ano | Select-String ":5432 |:6379 "
