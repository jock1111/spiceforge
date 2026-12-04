# Installs the SpiceForge payload into the current user's Spicetify folder.
#
# Exit codes:
#   0  installed and applied
#   1  failed (message on screen and in activate.log)
#   2  installed, but Spotify was running so "spicetify apply" was skipped
#
# This script only touches the user's own Spicetify data folder. It never
# requests elevation and never downloads anything.

[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$PayloadDir,
    [string]$LogDir = '',
    [string]$AppVersion = '1.0.1'
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'common.ps1')

$logPath = Start-SpiceForgeLog -LogDir $LogDir -Name 'activate.log'
$exitCode = 0

try {
    Write-Host "SpiceForge $AppVersion activation"
    Write-Host ''

    $resolvedPayload = (Resolve-Path -LiteralPath $PayloadDir -ErrorAction Stop).Path
    $appSource = Join-Path $resolvedPayload 'CustomApps\spiceforge'
    $extensionSource = Join-Path $resolvedPayload 'Extensions\spiceforge.js'
    if (-not (Test-Path -LiteralPath $appSource -PathType Container)) {
        throw "The installer payload is incomplete: $appSource was not found."
    }
    if (-not (Test-Path -LiteralPath $extensionSource -PathType Leaf)) {
        throw "The installer payload is incomplete: $extensionSource was not found."
    }

    $spotify = Find-SpotifyExe
    if ($spotify) {
        Write-Host "Spotify:        $spotify"
    } else {
        Write-Warning 'Spotify was not found in the usual locations. SpiceForge can still be installed, but Spotify must be installed before it can be patched.'
    }

    $config = Get-SpicetifyConfigPath
    if (-not $config) {
        $cliHint = Find-SpicetifyCli
        if (-not $cliHint) {
            throw 'Spicetify is not installed. Install it from https://spicetify.app/docs/getting-started, run "spicetify backup apply" once, then run this installer again.'
        }
        throw "Spicetify's config-xpui.ini was not found. Run ""spicetify backup apply"" once to initialize Spicetify, then run this installer again."
    }
    Write-Host "Spicetify:      $config"

    $cli = Find-SpicetifyCli
    if (-not $cli) {
        throw 'The Spicetify CLI was not found. Reinstall Spicetify (https://spicetify.app) so "spicetify.exe" is on PATH, then run this installer again.'
    }
    Write-Host "Spicetify CLI:  $cli"

    $originalCustomApps = Get-IniValue -ConfigPath $config -Key 'custom_apps'
    $originalExtensions = Get-IniValue -ConfigPath $config -Key 'extensions'

    $backupDir = Backup-SpicetifyConfig -ConfigPath $config -Reason 'install'
    Write-Host "Config backup:  $backupDir"

    $settingsDir = Join-Path $env:APPDATA 'spicetify'
    $customAppsDir = Join-Path $settingsDir 'CustomApps'
    $extensionsDir = Join-Path $settingsDir 'Extensions'
    $themesDir = Join-Path $settingsDir 'Themes'
    New-Item -ItemType Directory -Path $customAppsDir -Force | Out-Null
    New-Item -ItemType Directory -Path $extensionsDir -Force | Out-Null
    New-Item -ItemType Directory -Path $themesDir -Force | Out-Null

    # Pin the configuration from the first install. The snapshot lives outside
    # spiceforge-backup so pruning can never delete it; updates must not
    # overwrite it, and a full uninstall restores exactly this file.
    $originalConfig = Join-Path $settingsDir 'spiceforge-original.ini'
    $originalMarker = Join-Path $settingsDir 'spiceforge-original.json'
    if (-not (Test-Path -LiteralPath $originalConfig -PathType Leaf)) {
        Copy-Item -LiteralPath $config -Destination $originalConfig -Force
        [pscustomobject]@{
            app       = 'SpiceForge'
            config    = $originalConfig
            backup    = $backupDir
            createdAt = (Get-Date).ToString('o')
            version   = $AppVersion
        } | ConvertTo-Json -Depth 2 | Set-Content -LiteralPath $originalMarker -Encoding UTF8
        Write-Host "Original config: $originalConfig"
    }

    $appTarget = Join-Path $customAppsDir 'spiceforge'
    if (Test-Path -LiteralPath $appTarget) {
        Remove-Item -LiteralPath $appTarget -Recurse -Force
    }
    Copy-Item -LiteralPath $appSource -Destination $appTarget -Recurse -Force
    Write-Host "App:            $appTarget"

    Copy-Item -LiteralPath $extensionSource -Destination (Join-Path $extensionsDir 'spiceforge.js') -Force
    Write-Host "Extension:      $(Join-Path $extensionsDir 'spiceforge.js')"

    $themeSource = Join-Path $resolvedPayload 'Themes'
    if (Test-Path -LiteralPath $themeSource -PathType Container) {
        Get-ChildItem -LiteralPath $themesDir -Directory -ErrorAction SilentlyContinue |
            Where-Object { $_.Name -like 'spiceforge-*' } |
            ForEach-Object { Remove-Item -LiteralPath $_.FullName -Recurse -Force }
        $themeCount = 0
        Get-ChildItem -LiteralPath $themeSource -Directory | ForEach-Object {
            Copy-Item -LiteralPath $_.FullName -Destination (Join-Path $themesDir $_.Name) -Recurse -Force
            $themeCount += 1
        }
        Write-Host "Themes:         $themeCount native exports"
    }

    Update-IniListKey -ConfigPath $config -Key 'custom_apps' -Item 'spiceforge'
    Update-IniListKey -ConfigPath $config -Key 'extensions' -Item 'spiceforge.js'
    Write-Host 'Registered SpiceForge in custom_apps and extensions.'

    $metadata = [pscustomobject]@{
        app                = 'SpiceForge'
        version            = $AppVersion
        installedAt        = (Get-Date).ToString('o')
        backup             = $backupDir
        originalCustomApps = $originalCustomApps
        originalExtensions = $originalExtensions
    }
    $metadata | ConvertTo-Json -Depth 3 |
        Set-Content -LiteralPath (Join-Path $backupDir 'install.json') -Encoding UTF8

    $applyCode = Invoke-SpicetifyApply -CliPath $cli
    if ($applyCode -eq 2) {
        Write-Warning 'SpiceForge was installed, but Spotify is running so the patch was not applied.'
        Write-Host 'Quit Spotify from the tray icon, then run: spicetify apply'
        $exitCode = 2
    } else {
        Write-Host ''
        Write-Host 'SpiceForge is active. Start Spotify and click the paintbrush in the top bar,'
        Write-Host 'or open SpiceForge from the sidebar.'
        $exitCode = 0
    }
} catch {
    Write-Host ''
    Write-Host "ERROR: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "Log: $logPath" -ForegroundColor Yellow
    $exitCode = 1
} finally {
    try {
        Stop-Transcript | Out-Null
    } catch {
        # No transcript was running.
    }
}

exit $exitCode
