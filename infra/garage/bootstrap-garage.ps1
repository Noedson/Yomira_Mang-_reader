param(
    [string]$Capacidade = "50G",
    [string]$NomeChave = "yomira-app"
)

$ErrorActionPreference = "Continue"
$RepoRoot = (Resolve-Path "$PSScriptRoot\..\..").Path

Push-Location $RepoRoot
try {
    Write-Host "Subindo container yomira-garage..." -ForegroundColor Cyan
    docker compose up -d garage | Out-Null

    $status = ""
    $nodeId = ""
    for ($i = 0; $i -lt 15; $i++) {
        $status = docker exec yomira-garage /garage status 2>&1 | Out-String
        foreach ($line in ($status -split "`n")) {
            if ($line -match "^\s*([0-9a-f]{16})\s+") {
                $nodeId = $Matches[1]
                break
            }
        }
        if ($nodeId) { break }
        Start-Sleep -Seconds 1
    }
    if (-not $nodeId) {
        throw "Nao foi possivel identificar o Node ID do Garage.`n$status"
    }

    $layoutShow = docker exec yomira-garage /garage layout show 2>&1 | Out-String
    if ($layoutShow -notmatch "dc1") {
        Write-Host "Configurando layout inicial (zona dc1, capacidade $Capacidade)..." -ForegroundColor Cyan
        docker exec yomira-garage /garage layout assign -z dc1 -c $Capacidade $nodeId 2>&1 | Out-Null
        docker exec yomira-garage /garage layout apply --version 1 2>&1 | Out-Null
    }

    $keyInfo = docker exec yomira-garage /garage key info $NomeChave --show-secret 2>&1 | Out-String
    if ($LASTEXITCODE -ne 0) {
        Write-Host "Criando chave de acesso '$NomeChave'..." -ForegroundColor Cyan
        $keyInfo = docker exec yomira-garage /garage key create $NomeChave 2>&1 | Out-String
    }

    $accessKey = ""
    $secretKey = ""
    if ($keyInfo -match "Key ID:\s*(\S+)") { $accessKey = $Matches[1].Trim() }
    if ($keyInfo -match "Secret key:\s*(\S+)") { $secretKey = $Matches[1].Trim() }

    if (-not $accessKey -or -not $secretKey) {
        throw "Nao foi possivel extrair credenciais do Garage.`n$keyInfo"
    }

    foreach ($bucket in @("yomira-capas", "yomira-capitulos")) {
        docker exec yomira-garage /garage bucket create $bucket 2>&1 | Out-Null
        docker exec yomira-garage /garage bucket allow --read --write --owner $bucket --key $NomeChave 2>&1 | Out-Null
    }

    # Habilita leitura publica somente para o bucket de capas na porta 3902
    docker exec yomira-garage /garage bucket website --allow yomira-capas 2>&1 | Out-Null

    Write-Host "`nGarage pronto! Copie estas linhas para o seu .env:" -ForegroundColor Green
    Write-Host "STORAGE_ENDPOINT=http://127.0.0.1:3900"
    Write-Host "STORAGE_REGIAO=garage"
    Write-Host "STORAGE_ACCESS_KEY=$accessKey"
    Write-Host "STORAGE_SECRET_KEY=$secretKey"
    Write-Host "STORAGE_BUCKET_CAPAS=yomira-capas"
    Write-Host "STORAGE_BUCKET_CAPITULOS=yomira-capitulos"
    Write-Host "STORAGE_PUBLIC_CAPAS_URL=http://yomira-capas.web.garage.localhost:3902"
} finally {
    Pop-Location
}
