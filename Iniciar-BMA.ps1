param([switch]$SemNavegador)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
Set-Location -LiteralPath $PSScriptRoot
function Find-Executable($Name, $Candidates) {
    $command = Get-Command $Name -ErrorAction SilentlyContinue
    if ($command) { return $command.Source }
    foreach ($candidate in $Candidates) {
        if ($candidate -and (Test-Path -LiteralPath $candidate)) { return (Resolve-Path -LiteralPath $candidate).Path }
    }
    throw "Nao foi encontrado $Name. Instale Node.js 22.12+ e Java 17+."
}
function Ready($Url) {
    try { $null = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 2; return $true }
    catch { if ($_.Exception.Response) { return [int]$_.Exception.Response.StatusCode -in 200,401,403 }; return $false }
}
function Wait-Service($Url, $Process, $Name) {
    for ($attempt = 0; $attempt -lt 180; $attempt++) {
        if (Ready $Url) { return }
        if ($Process.HasExited) { throw "$Name encerrou. Consulte a pasta logs." }
        Start-Sleep -Seconds 1
    }
    throw "$Name nao respondeu a tempo. Consulte a pasta logs. O estado do banco na AWS nao foi confirmado."
}
New-Item -ItemType Directory -Path (Join-Path $PSScriptRoot 'logs') -Force | Out-Null
function Start-Bma {
    $node = Find-Executable 'node' @("$env:USERPROFILE\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe")
    $runtimePath = Join-Path $PSScriptRoot '../../work/bma-runtime.json'
    if (Test-Path -LiteralPath $runtimePath) {
        $runtime = Get-Content -Raw -LiteralPath $runtimePath | ConvertFrom-Json
        if ($runtime.extendedApi -eq $true) {
            if (!$env:BMA_API_EXTENDED) { $env:BMA_API_EXTENDED = 'true' }
            if (!$env:BMA_ADMIN_IDS) { $env:BMA_ADMIN_IDS = $runtime.adminIds -join ',' }
        }
    }
    $extended = $env:BMA_API_EXTENDED -eq 'true'
    $apiPort = if ($extended) { '8082' } else { '8080' }
    $localApiOrigin = "http://127.0.0.1:$apiPort"
    if (-not $env:BMA_API_ORIGIN) { $env:BMA_API_ORIGIN = $localApiOrigin }
    $panelPort = if ($env:PORT) { $env:PORT } elseif ($extended) { '4175' } else { '4173' }
    $env:PORT = $panelPort
    $panelUrl = "http://127.0.0.1:$panelPort"
    if (-not (Ready "$panelUrl/config.json")) {
        Write-Output 'Iniciando o painel...'
        $frontProcess = Start-Process -FilePath $node -ArgumentList @('"' + (Join-Path $PSScriptRoot 'server.mjs') + '"') -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput 'logs/front.log' -RedirectStandardError 'logs/front-error.log'
    }
    if (-not (Ready "$env:BMA_API_ORIGIN/api/estoque")) {
        if ($env:BMA_API_ORIGIN -ne $localApiOrigin) { throw 'A API configurada nao esta acessivel.' }
        $localJava = Get-ChildItem -Path "$PSScriptRoot/../../work/java/*/bin/java.exe" -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty FullName
        $java = Find-Executable 'java' @("$env:JAVA_HOME\bin\java.exe", $localJava)
        if (-not $env:SPRING_DATASOURCE_URL -or -not $env:SPRING_DATASOURCE_USERNAME -or -not $env:SPRING_DATASOURCE_PASSWORD -or -not $env:BMA_JWT_SECRET) {
            $zipPath = @((Join-Path $PSScriptRoot 'bma-api.zip'), (Join-Path $PSScriptRoot '../../work/bma-api.zip'), (Join-Path ([Environment]::GetFolderPath('Desktop')) 'bma-api.zip')) | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
            if (-not $zipPath) { throw 'Configuracao da API ausente. Forneca o bma-api.zip original ou configure SPRING_DATASOURCE_URL, SPRING_DATASOURCE_USERNAME, SPRING_DATASOURCE_PASSWORD e BMA_JWT_SECRET.' }
            Add-Type -AssemblyName System.IO.Compression.FileSystem
            $archive = [IO.Compression.ZipFile]::OpenRead($zipPath)
            try {
                $entry = $archive.Entries | Where-Object FullName -like '*src/main/resources/application.properties' | Select-Object -First 1
                $reader = New-Object IO.StreamReader($entry.Open())
                try { $properties = $reader.ReadToEnd() } finally { $reader.Dispose() }
                foreach ($key in 'url','username','password') {
                    $match = [regex]::Match($properties, "(?m)^spring\.datasource\.$key\s*=(.*)$")
                    if (-not $match.Success) { throw 'Configuracao de banco ausente no ZIP original.' }
                    [Environment]::SetEnvironmentVariable("SPRING_DATASOURCE_$($key.ToUpper())", $match.Groups[1].Value.Trim(), 'Process')
                }
                $entry = $archive.Entries | Where-Object FullName -like '*/security/JwtService.java' | Select-Object -First 1
                $reader = New-Object IO.StreamReader($entry.Open())
                try { $jwt = $reader.ReadToEnd() } finally { $reader.Dispose() }
                $match = [regex]::Match($jwt, 'SECRET_KEY\s*=\s*"([^"]+)"')
                if (-not $match.Success) { throw 'Chave de autenticacao ausente no ZIP original.' }
                $env:BMA_JWT_SECRET = $match.Groups[1].Value
            } finally { $archive.Dispose() }
        }
        $apiJar = if ($extended) {
            'runtime/bma-api-extended.jar'
        } else {
            'runtime/bma-api.jar'
        }
        if (!(Test-Path -LiteralPath $apiJar)) { throw 'Arquivo executavel da API nao encontrado.' }
        $env:SERVER_PORT = $apiPort
        $env:SERVER_ADDRESS = '127.0.0.1'
        Write-Output 'Iniciando a API e conectando ao banco configurado...'
        $apiProcess = Start-Process -FilePath $java -ArgumentList @('-jar', $apiJar) -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput 'logs/api.log' -RedirectStandardError 'logs/api-error.log'
        Wait-Service "$env:BMA_API_ORIGIN/api/estoque" $apiProcess 'API'
    }
    if ($frontProcess) {
        Wait-Service "$panelUrl/config.json" $frontProcess 'Painel'
    }
    if (-not $SemNavegador) {
        Start-Process "$panelUrl/#dashboard"
        Write-Output 'BMA aberto. Faca login ou cadastre-se para acessar os dados.'
    }
}

if (!$SemNavegador) {
    Start-Bma
    return
}

$mutex = [System.Threading.Mutex]::new($false, 'Local\BMA.LocalStartup')
$acquired = $false
try {
    try { $acquired = $mutex.WaitOne(0) }
    catch [System.Threading.AbandonedMutexException] { $acquired = $true }
    if (!$acquired) { return }
    Write-Output 'Monitor local do BMA iniciado.'
    while ($true) {
        try {
            Start-Bma
        } catch {
            Add-Content -LiteralPath (Join-Path $PSScriptRoot 'logs/startup-error.log') -Value ('{0:s} {1}' -f (Get-Date), $_.Exception.Message)
        }
        Start-Sleep -Seconds 5
    }
} finally {
    if ($acquired) { $mutex.ReleaseMutex() }
    $mutex.Dispose()
}
