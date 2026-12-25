$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$mysql = Test-NetConnection -ComputerName "127.0.0.1" -Port 3306 -InformationLevel Quiet
if (-not $mysql) {
  throw "MySQL port 3306 is not reachable. Start your MySQL 8 Windows service, then run this script again."
}

$dbUser = Read-Host "MySQL username [root]"
if ([string]::IsNullOrWhiteSpace($dbUser)) { $dbUser = "root" }
$securePassword = Read-Host "MySQL password" -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
try { $env:DB_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
$env:DB_USERNAME = $dbUser
$env:SPRING_PROFILES_ACTIVE = "local"
$env:PILLU_TIME_ZONE = "Asia/Kolkata"
$env:VITE_API_BASE_URL = ""

$apiKey = Read-Host "Gemini API key (optional; press Enter to skip)"
if (-not [string]::IsNullOrWhiteSpace($apiKey)) { $env:AI_API_KEY = $apiKey }

Push-Location (Join-Path $root "frontend")
try {
  npm install
  if ($LASTEXITCODE -ne 0) { throw "Frontend dependency installation failed." }
  npm run build -- --outDir ../backend/src/main/resources/static --emptyOutDir
  if ($LASTEXITCODE -ne 0) { throw "Frontend build failed." }
}
finally { Pop-Location }

Push-Location $root
try {
  Write-Host "Starting Pillu AI on http://localhost:8080" -ForegroundColor Green
  Write-Host "For Android on the same Wi-Fi, open http://192.168.1.58:8080 (or your current PC LAN IP)." -ForegroundColor Cyan
  mvn -f backend/pom.xml spring-boot:run
  if ($LASTEXITCODE -ne 0) { throw "Pillu AI backend exited with an error." }
}
finally {
  Pop-Location
  Remove-Item Env:DB_PASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:AI_API_KEY -ErrorAction SilentlyContinue
  Remove-Item Env:SPRING_PROFILES_ACTIVE -ErrorAction SilentlyContinue
}
