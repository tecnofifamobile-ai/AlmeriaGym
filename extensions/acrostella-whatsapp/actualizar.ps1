# Actualizador manual: no modifica perfiles ni datos de Chrome.
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$taskBase = 'https://almeriagym.example.invalid/descargas'
$taskFolder = [IO.Path]::GetFullPath($PSScriptRoot)
$taskTemp = Join-Path ([IO.Path]::GetTempPath()) ('acrostella-update-' + [guid]::NewGuid())
$taskFiles = @('manifest.json', 'background.js', 'content.js', 'whatsapp-api.js', 'README.md', 'Actualizar.cmd', 'actualizar.ps1', 'vendor/wppconnect-wa.js', 'vendor/LICENSE-wa-js', 'vendor/wppconnect-wa.js.LICENSE.txt', 'vendor/README.md')
$taskCopied = @()
$taskBackupReady = $false
try {
  if (!(Test-Path -LiteralPath (Join-Path $taskFolder 'manifest.json'))) { throw 'Ejecuta Actualizar desde la carpeta de la extension.' }
  Write-Host 'Buscando la ultima version de AcroStella...'
  $taskMeta = Invoke-RestMethod -Uri "$taskBase/acrostella-whatsapp-version.json" -TimeoutSec 30 -Headers @{ 'Cache-Control' = 'no-cache' }
  if ($taskMeta.version -notmatch '^\d+\.\d+\.\d+$' -or $taskMeta.sha256 -notmatch '^[a-f0-9]{64}$') { throw 'Respuesta de actualizacion incorrecta.' }
  $taskNames = @($taskMeta.archivos.PSObject.Properties.Name)
  if ($taskNames.Count -ne $taskFiles.Count -or @(Compare-Object $taskFiles $taskNames).Count -ne 0) { throw 'La lista de archivos no es compatible con este actualizador.' }
  New-Item -ItemType Directory -Path $taskTemp | Out-Null
  $taskZip = Join-Path $taskTemp 'extension.zip'
  Invoke-WebRequest -UseBasicParsing -Uri "$taskBase/acrostella-whatsapp.zip?v=$($taskMeta.sha256)" -OutFile $taskZip -TimeoutSec 60
  if ((Get-FileHash -LiteralPath $taskZip -Algorithm SHA256).Hash.ToLowerInvariant() -ne $taskMeta.sha256) { throw 'Descarga incompleta o version distinta. Vuelve a intentarlo.' }
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $taskArchive = [IO.Compression.ZipFile]::OpenRead($taskZip)
  try {
    $taskEntries = @($taskArchive.Entries.FullName)
    $taskExpected = @($taskFiles | ForEach-Object { 'acrostella-whatsapp/' + $_ })
    if ($taskEntries.Count -ne $taskExpected.Count -or @(Compare-Object $taskExpected $taskEntries).Count -ne 0) { throw 'El paquete contiene rutas inesperadas.' }
  } finally { $taskArchive.Dispose() }
  $taskStage = Join-Path $taskTemp 'stage'
  [IO.Compression.ZipFile]::ExtractToDirectory($taskZip, $taskStage)
  $taskSource = Join-Path $taskStage 'acrostella-whatsapp'
  foreach ($taskFile in $taskFiles) {
    if ((Get-FileHash -LiteralPath (Join-Path $taskSource $taskFile) -Algorithm SHA256).Hash.ToLowerInvariant() -ne $taskMeta.archivos.$taskFile) { throw "Archivo incorrecto: $taskFile" }
  }
  $taskManifest = Get-Content -LiteralPath (Join-Path $taskSource 'manifest.json') -Raw | ConvertFrom-Json
  if ($taskManifest.version -ne $taskMeta.version -or $taskManifest.manifest_version -ne 3) { throw 'Version de extension incorrecta.' }
  $taskBackup = Join-Path $taskTemp 'backup'
  foreach ($taskFile in $taskFiles) {
    $taskOld = Join-Path $taskFolder $taskFile
    $taskSave = Join-Path $taskBackup $taskFile
    if (Test-Path -LiteralPath $taskOld) {
      New-Item -ItemType Directory -Force -Path (Split-Path $taskSave) | Out-Null
      Copy-Item -LiteralPath $taskOld -Destination $taskSave
    }
  }
  $taskBackupReady = $true
  foreach ($taskFile in $taskFiles) {
    $taskTarget = Join-Path $taskFolder $taskFile
    New-Item -ItemType Directory -Force -Path (Split-Path $taskTarget) | Out-Null
    $taskCopied += $taskFile
    Copy-Item -LiteralPath (Join-Path $taskSource $taskFile) -Destination $taskTarget -Force
  }
  Write-Host "Actualizada a $($taskMeta.version). Tus datos y vinculaciones se conservan."
  Write-Host 'Chrome: chrome://extensions -> AcroStella -> Recargar. Despues recarga WhatsApp Web.'
} catch {
  if ($taskBackupReady) {
    foreach ($taskFile in $taskCopied) {
      $taskSave = Join-Path $taskBackup $taskFile
      $taskTarget = Join-Path $taskFolder $taskFile
      if (Test-Path -LiteralPath $taskSave) { Copy-Item -LiteralPath $taskSave -Destination $taskTarget -Force }
      else { Remove-Item -LiteralPath $taskTarget -Force -ErrorAction SilentlyContinue }
    }
  }
  Write-Host "No se pudo actualizar: $($_.Exception.Message)" -ForegroundColor Red
  Write-Host "Archivos temporales/copia: $taskTemp"
  exit 1
}
# Solo limpiar el directorio temporal exacto creado arriba, nunca la extension.
$taskResolved = [IO.Path]::GetFullPath($taskTemp)
$taskTempRoot = [IO.Path]::GetFullPath([IO.Path]::GetTempPath()).TrimEnd('\') + '\'
if ($taskResolved.StartsWith($taskTempRoot, [StringComparison]::OrdinalIgnoreCase) -and (Split-Path $taskResolved -Leaf) -match '^acrostella-update-[a-f0-9-]{36}$') {
  Remove-Item -LiteralPath $taskResolved -Recurse -Force
}
