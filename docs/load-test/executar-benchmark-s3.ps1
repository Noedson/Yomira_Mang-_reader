param(
    [string]$PastaObra = "",
    [string[]]$Provedores = @("minio", "seaweedfs", "garage")
)

$ErrorActionPreference = "Stop"
$RepoRoot = (Resolve-Path "$PSScriptRoot\..\..").Path
$BackendDir = Join-Path $RepoRoot "yomira-backend"
$EnvFile = Join-Path $RepoRoot ".env"
if (-not $PastaObra) {
    $PastaObra = Join-Path $RepoRoot "O Ponto de Vista do Leitor Onisciente"
}

function Ler-EnvVar([string]$Chave) {
    if (-not (Test-Path $EnvFile)) { return "" }
    $linha = Get-Content $EnvFile | Where-Object { $_ -match "^\s*$Chave=(.*)$" } | Select-Object -First 1
    if ($linha -match "^\s*$Chave=(.*)$") {
        return $Matches[1].Trim().Trim('"').Trim("'")
    }
    return ""
}

function Aguardar-Porta([int]$Porta, [int]$TimeoutSeg = 30) {
    $fim = (Get-Date).AddSeconds($TimeoutSeg)
    while ((Get-Date) -lt $fim) {
        try {
            $tcp = New-Object System.Net.Sockets.TcpClient
            $tcp.Connect("127.0.0.1", $Porta)
            $tcp.Close()
            return
        } catch {
            Start-Sleep -Milliseconds 500
        }
    }
    throw "Timeout aguardando porta $Porta"
}

function Converter-MemParaMb([string]$Texto) {
    $inv = [System.Globalization.CultureInfo]::InvariantCulture
    if ($Texto -match "([\d\.]+)\s*GiB") { return [double]::Parse($Matches[1], $inv) * 1024.0 }
    if ($Texto -match "([\d\.]+)\s*MiB") { return [double]::Parse($Matches[1], $inv) }
    if ($Texto -match "([\d\.]+)\s*KiB") { return [double]::Parse($Matches[1], $inv) / 1024.0 }
    if ($Texto -match "([\d\.]+)\s*GB")  { return [double]::Parse($Matches[1], $inv) * 1000.0 }
    if ($Texto -match "([\d\.]+)\s*MB")  { return [double]::Parse($Matches[1], $inv) }
    return 0.0
}

function Configurar-Garage {
    $prev = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
    Start-Sleep -Seconds 2
    $status = docker exec yomira-garage /garage status 2>&1 | Out-String
    $nodeId = ""
    foreach ($line in ($status -split "`n")) {
        if ($line -match "^\s*([0-9a-f]{16})\s+") {
            $nodeId = $Matches[1]
            break
        }
    }
    if (-not $nodeId) {
        throw "Nao foi possivel identificar o Node ID do Garage.`n$status"
    }

    $layoutShow = docker exec yomira-garage /garage layout show 2>&1 | Out-String
    if ($layoutShow -notmatch "dc1") {
        docker exec yomira-garage /garage layout assign -z dc1 -c 10G $nodeId 2>&1 | Out-Null
        docker exec yomira-garage /garage layout apply --version 1 2>&1 | Out-Null
    }

    $keyInfo = docker exec yomira-garage /garage key info yomira-bench --show-secret 2>&1 | Out-String
    if ($LASTEXITCODE -ne 0) {
        $keyInfo = docker exec yomira-garage /garage key create yomira-bench 2>&1 | Out-String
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
        docker exec yomira-garage /garage bucket allow --read --write --owner $bucket --key yomira-bench 2>&1 | Out-Null
    }

    return @{ AccessKey = $accessKey; SecretKey = $secretKey }
    } finally {
        $ErrorActionPreference = $prev
    }
}

function Parar-TodosS3 {
    $prev = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    foreach ($c in @("yomira-minio", "yomira-seaweedfs", "yomira-garage")) {
        $existe = docker ps -q -f "name=^/$c$" 2>$null
        if ($existe) {
            docker stop $c 2>$null | Out-Null
        }
    }
    $ErrorActionPreference = $prev
}

function Executar-Rodada([string]$Provedor, [string]$Container, [int]$Porta, [string]$Endpoint, [string]$Regiao, [string]$AccessKey, [string]$SecretKey) {
    Write-Host "`n============================================================" -ForegroundColor Cyan
    Write-Host " Iniciando benchmark: $Provedor (Obra real: $PastaObra)" -ForegroundColor Cyan
    Write-Host "============================================================" -ForegroundColor Cyan

    Parar-TodosS3

    Push-Location $RepoRoot
    try {
        docker compose --profile $Provedor up -d $Provedor | Out-Null
        Aguardar-Porta -Porta $Porta -TimeoutSeg 30

        if ($Provedor -eq "garage") {
            $creds = Configurar-Garage
            $AccessKey = $creds.AccessKey
            $SecretKey = $creds.SecretKey
        }
    } finally {
        Pop-Location
    }

    $statsFile = Join-Path $env:TEMP "yomira_stats_$Provedor.txt"
    if (Test-Path $statsFile) { Remove-Item $statsFile -Force }

    $job = Start-Job -ScriptBlock {
        param($c, $out)
        while ($true) {
            $line = docker stats $c --no-stream --format "{{.CPUPerc}}|{{.MemUsage}}" 2>$null
            if ($line) { Add-Content -Path $out -Value $line }
            Start-Sleep -Milliseconds 750
        }
    } -ArgumentList $Container, $statsFile

    $resultadoLinha = ""
    Push-Location $BackendDir
    try {
        $env:STORAGE_ENDPOINT = $Endpoint
        $env:STORAGE_REGIAO = $Regiao
        $env:STORAGE_ACCESS_KEY = $AccessKey
        $env:STORAGE_SECRET_KEY = $SecretKey
        $env:STORAGE_PUBLIC_CAPAS_URL = "$Endpoint/yomira-capas"

        $prevErr = $ErrorActionPreference
        $ErrorActionPreference = "Continue"
        $saida = & .\mvnw.cmd test `
            "-Dtest=ArmazenamentoBenchmarkTests" `
            "-Dbenchmark.s3=true" `
            "-Dbenchmark.provedor=$Provedor" `
            "-Dbenchmark.pastaObra=$PastaObra" 2>&1
        $exitCode = $LASTEXITCODE
        $ErrorActionPreference = $prevErr

        $resultadoLinha = ($saida | Select-String "BENCHMARK_RESULT\|" | Select-Object -First 1).Line
        if ($exitCode -ne 0 -or -not $resultadoLinha) {
            Write-Host ($saida | Out-String) -ForegroundColor Red
            throw "Benchmark falhou para $Provedor (exitCode=$exitCode)"
        }
        Write-Host $resultadoLinha -ForegroundColor Green
    } finally {
        Stop-Job $job -ErrorAction SilentlyContinue | Out-Null
        Remove-Job $job -Force -ErrorAction SilentlyContinue | Out-Null
        Pop-Location
        docker stop $Container 2>$null | Out-Null
    }

    $cpus = @()
    $mems = @()
    if (Test-Path $statsFile) {
        foreach ($l in (Get-Content $statsFile)) {
            $partes = $l -split "\|"
            if ($partes.Count -ge 2) {
                $cpuVal = ($partes[0] -replace "%", "").Trim()
                if ($cpuVal -match "[\d\.]+") { $cpus += [double]::Parse($cpuVal, [System.Globalization.CultureInfo]::InvariantCulture) }
                $memUsada = ($partes[1] -split "/")[0].Trim()
                $mems += (Converter-MemParaMb $memUsada)
            }
        }
    }

    $cpuMedia = if ($cpus.Count -gt 0) { [math]::Round(($cpus | Measure-Object -Average).Average, 1) } else { 0 }
    $cpuPico  = if ($cpus.Count -gt 0) { [math]::Round(($cpus | Measure-Object -Maximum).Maximum, 1) } else { 0 }
    $ramPico  = if ($mems.Count -gt 0) { [math]::Round(($mems | Measure-Object -Maximum).Maximum, 1) } else { 0 }

    $mapa = @{}
    foreach ($par in ($resultadoLinha -split "\|")) {
        if ($par -match "^([^=]+)=(.*)$") {
            $mapa[$Matches[1]] = $Matches[2]
        }
    }

    return [PSCustomObject]@{
        Provedor   = $Provedor
        DuracaoSeg = $mapa["duracaoSeg"]
        PagPorSeg  = $mapa["pagPorSeg"]
        MbPorSeg   = $mapa["mbPorSeg"]
        MediaMs    = $mapa["mediaMs"]
        P95Ms      = $mapa["p95Ms"]
        CpuMedia   = "$cpuMedia%"
        CpuPico    = "$cpuPico%"
        RamPicoMb  = "$ramPico MB"
        Erros      = $mapa["erros"]
    }
}

$minioKey = Ler-EnvVar "STORAGE_ACCESS_KEY"
$minioSecret = Ler-EnvVar "STORAGE_SECRET_KEY"
$minioPort = Ler-EnvVar "MINIO_API_PORT"
if (-not $minioPort) { $minioPort = "9000" }

$resultados = @()
if ($Provedores -contains "minio") {
    $resultados += Executar-Rodada -Provedor "minio" -Container "yomira-minio" -Porta ([int]$minioPort) -Endpoint "http://127.0.0.1:$minioPort" -Regiao "us-east-1" -AccessKey $minioKey -SecretKey $minioSecret
}
if ($Provedores -contains "seaweedfs") {
    $resultados += Executar-Rodada -Provedor "seaweedfs" -Container "yomira-seaweedfs" -Porta 8333 -Endpoint "http://127.0.0.1:8333" -Regiao "us-east-1" -AccessKey "yomira_seaweed_user" -SecretKey "yomira_seaweed_secret_key_local_2026"
}
if ($Provedores -contains "garage") {
    $resultados += Executar-Rodada -Provedor "garage" -Container "yomira-garage" -Porta 3900 -Endpoint "http://127.0.0.1:3900" -Regiao "garage" -AccessKey "" -SecretKey ""
}

Write-Host "`n==================== RESUMO COMPARATIVO ====================" -ForegroundColor Yellow
$resultados | Format-Table -AutoSize
