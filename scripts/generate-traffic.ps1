param(
  [string]$BaseUrl = "http://localhost:3000",
  [int]$Rounds = 5
)

Write-Host "Generating TaskFlow traffic against $BaseUrl ($Rounds rounds)..." -ForegroundColor Cyan

for ($i = 1; $i -le $Rounds; $i++) {
  Write-Host "Round $i/$Rounds"
  Invoke-RestMethod -Uri "$BaseUrl/health" -Method Get | Out-Null
  Invoke-RestMethod -Uri "$BaseUrl/api/tasks" -Method Get | Out-Null

  $body = @{
    title = "Traffic task #$i"
    description = "PowerShell smoke test"
    priority = "medium"
    category = "Monitoring"
  } | ConvertTo-Json

  $created = Invoke-RestMethod -Uri "$BaseUrl/api/tasks" -Method Post -ContentType "application/json" -Body $body
  if ($created.id) {
    $patch = @{ done = $true } | ConvertTo-Json
    Invoke-RestMethod -Uri "$BaseUrl/api/tasks/$($created.id)" -Method Patch -ContentType "application/json" -Body $patch | Out-Null
    Invoke-RestMethod -Uri "$BaseUrl/api/tasks/$($created.id)" -Method Delete | Out-Null
  }

  try { Invoke-WebRequest -Uri "$BaseUrl/api/tasks/missing-id-$i" -Method Patch -ContentType "application/json" -Body '{"done":true}' -ErrorAction SilentlyContinue | Out-Null } catch {}
  try { Invoke-WebRequest -Uri "$BaseUrl/api/tasks/simulate-error" -Method Get -ErrorAction SilentlyContinue | Out-Null } catch {}
  Invoke-RestMethod -Uri "$BaseUrl/api/tasks/simulate-slow" -Method Get | Out-Null
  Start-Sleep -Seconds 1
}

Write-Host "Done! Open Grafana at http://localhost:3001 and Prometheus at http://localhost:9090" -ForegroundColor Green
