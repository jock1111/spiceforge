# Installs the SpiceForge payload into the current user's Spicetify folder.
#
# The install is transactional: a config snapshot, the previous app, extension,
# themes and ownership manifest are kept in spiceforge-transaction until
# "spicetify apply" succeeds. Any failure restores that snapshot automatically.
#
# Exit codes:
#   0  installed and applied
#   1  failed and rolled back (message on screen and in activate.log)
#   2  installed, but Spotify was running so "spicetify apply" was skipped
#
# This script only touches the user's own Spicetify data folder. It never
# requests elevation and never downloads anything.

[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$PayloadDir,
    [string]$LogDir = '',
    [string]$AppVersion = '1.0.3'
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'common.ps1')

$logPath = Start-SpiceForgeLog -LogDir $LogDir -Name 'activate.log'
$exitCode = 0
$transaction = $null
$cli = $null
$config = $null

function Read-OwnershipManifest {
    param([string]$Path)
    if (-not $Path -or -not (Test-Path -LiteralPath $Path -PathType Leaf)) {
        return $null
    }
    try {
        return Get-Content -LiteralPath $Path -Raw | ConvertFrom-Json
    } catch {
        Write-Warning "Could not read the existing ownership manifest at $Path"
        return $null
    }
}

function Save-TransactionState {
    param($Transaction)
    if (-not $Transaction) { return }
    $state = [ordered]@{
        status              = $Transaction.Status
        configPath          = $Transaction.ConfigPath
        settingsDir         = $Transaction.SettingsDir
        appTarget           = $Transaction.AppTarget
        extensionTarget     = $Transaction.ExtensionTarget
        themesDir           = $Transaction.ThemesDir
        ownershipPath       = $Transaction.OwnershipPath
        originalConfig      = $Transaction.OriginalConfig
        originalMarker      = $Transaction.OriginalMarker
        appExisted          = [bool]$Transaction.AppExisted
        extensionExisted    = [bool]$Transaction.ExtensionExisted
        ownershipExisted    = [bool]$Transaction.OwnershipExisted
        originalConfigCreated = [bool]$Transaction.OriginalConfigCreated
        themes              = $Transaction.ThemeExisted
    }
    $state | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath (Join-Path $Transaction.Root 'state.json') -Encoding UTF8
}

function New-SpiceForgeTransaction {
    param(
        [Parameter(Mandatory = $true)][string]$ConfigPath,
        [Parameter(Mandatory = $true)][string]$SettingsDir,
        [Parameter(Mandatory = $true)][string[]]$ThemeNames
    )

    $root = Join-Path $SettingsDir 'spiceforge-transaction'
    if (Test-Path -LiteralPath $root) {
        if (Test-Path -LiteralPath (Join-Path $root 'state.json') -PathType Leaf) {
            Restore-SpiceForgeTransaction -Root $root
        } else {
            # Snapshot creation failed before any target was changed. The
            # half-written folder is safe to discard.
            Remove-Item -LiteralPath $root -Recurse -Force
        }
    }
    New-Item -ItemType Directory -Path $root -Force | Out-Null
    New-Item -ItemType Directory -Path (Join-Path $root 'themes') -Force | Out-Null

    $appTarget = Join-Path $SettingsDir 'CustomApps\spiceforge'
    $extensionTarget = Join-Path $SettingsDir 'Extensions\spiceforge.js'
    $themesDir = Join-Path $SettingsDir 'Themes'
    $ownershipPath = Join-Path $SettingsDir 'spiceforge-ownership.json'
    $originalConfig = Join-Path $SettingsDir 'spiceforge-original.ini'
    $originalMarker = Join-Path $SettingsDir 'spiceforge-original.json'

    Copy-Item -LiteralPath $ConfigPath -Destination (Join-Path $root 'config-xpui.ini') -Force

    $appExisted = Test-Path -LiteralPath $appTarget -PathType Container
    if ($appExisted) {
        Copy-Item -LiteralPath $appTarget -Destination (Join-Path $root 'app') -Recurse -Force
    }
    $extensionExisted = Test-Path -LiteralPath $extensionTarget -PathType Leaf
    if ($extensionExisted) {
        Copy-Item -LiteralPath $extensionTarget -Destination (Join-Path $root 'extension.js') -Force
    }
    $ownershipExisted = Test-Path -LiteralPath $ownershipPath -PathType Leaf
    if ($ownershipExisted) {
        Copy-Item -LiteralPath $ownershipPath -Destination (Join-Path $root 'ownership.json') -Force
    }

    $themeExisted = [ordered]@{}
    foreach ($name in @($ThemeNames | Select-Object -Unique)) {
        if ([string]::IsNullOrWhiteSpace($name)) { continue }
        if (-not (Test-SpiceThemeName $name)) {
            throw "The installer payload contains an invalid theme folder name: $name"
        }
        $target = Join-Path $themesDir $name
        $exists = Test-Path -LiteralPath $target -PathType Container
        $themeExisted[$name] = $exists
        if ($exists) {
            Copy-Item -LiteralPath $target -Destination (Join-Path (Join-Path $root 'themes') $name) -Recurse -Force
        }
    }

    $transaction = [pscustomobject]@{
        Root                  = $root
        Status                = 'active'
        ConfigPath            = $ConfigPath
        SettingsDir           = $SettingsDir
        AppTarget             = $appTarget
        ExtensionTarget       = $extensionTarget
        ThemesDir             = $themesDir
        OwnershipPath         = $ownershipPath
        OriginalConfig        = $originalConfig
        OriginalMarker        = $originalMarker
        AppExisted            = $appExisted
        ExtensionExisted      = $extensionExisted
        OwnershipExisted      = $ownershipExisted
        OriginalConfigCreated = $false
        ThemeExisted          = $themeExisted
    }
    Save-TransactionState -Transaction $transaction
    return $transaction
}

function Complete-SpiceForgeTransaction {
    param($Transaction)
    if (-not $Transaction) { return }
    $Transaction.Status = 'committed'
    try {
        Save-TransactionState -Transaction $Transaction
    } catch {
        Write-Warning "Could not mark the transaction complete: $($_.Exception.Message)"
    }
    try {
        Remove-Item -LiteralPath $Transaction.Root -Recurse -Force
    } catch {
        Write-Warning "Could not remove the transaction folder $($Transaction.Root): $($_.Exception.Message)"
    }
}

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

    Assert-SpicetifyCompatibility -CliPath $cli -SpotifyPath $spotify | Out-Null

    $settingsDir = Split-Path -Parent $config
    $customAppsDir = Join-Path $settingsDir 'CustomApps'
    $extensionsDir = Join-Path $settingsDir 'Extensions'
    $themesDir = Join-Path $settingsDir 'Themes'
    New-Item -ItemType Directory -Path $customAppsDir -Force | Out-Null
    New-Item -ItemType Directory -Path $extensionsDir -Force | Out-Null
    New-Item -ItemType Directory -Path $themesDir -Force | Out-Null

    $ownershipPath = Join-Path $settingsDir 'spiceforge-ownership.json'
    $oldManifest = Read-OwnershipManifest -Path $ownershipPath
    $themeSource = Join-Path $resolvedPayload 'Themes'
    $payloadThemes = @()
    if (Test-Path -LiteralPath $themeSource -PathType Container) {
        $payloadThemes = @(Get-ChildItem -LiteralPath $themeSource -Directory | Select-Object -ExpandProperty Name)
    }
    $oldThemeNames = @()
    if ($oldManifest -and $oldManifest.themes) {
        $oldThemeNames = @(Get-SpiceOwnedThemeNames -Manifest $oldManifest)
    }
    $themeNames = @($payloadThemes + $oldThemeNames | Select-Object -Unique)

    $transaction = New-SpiceForgeTransaction -ConfigPath $config -SettingsDir $settingsDir -ThemeNames $themeNames
    $backupDir = Backup-SpicetifyConfig -ConfigPath $config -Reason 'install'
    Write-Host "Config backup:  $backupDir"

    $originalCustomApps = Get-IniValue -ConfigPath $config -Key 'custom_apps'
    $originalExtensions = Get-IniValue -ConfigPath $config -Key 'extensions'
    $originalCurrentTheme = Get-IniValue -ConfigPath $config -Key 'current_theme' -Section 'Setting'
    # An upgrade may find a SpiceForge theme selected. Keep the theme the
    # user had before the first install instead of recording our own.
    if ($oldManifest -and $oldManifest.originalCurrentTheme) {
        $previousOriginal = [string]$oldManifest.originalCurrentTheme
        # Validate before carrying it into the new manifest: a stale or edited
        # value must not be persisted for uninstall to trip over later.
        if ($previousOriginal -and (Test-SpiceThemeDirectoryName -Name $previousOriginal) -and $oldThemeNames -notcontains $previousOriginal) {
            $originalCurrentTheme = $previousOriginal
        }
    }
    # A manifest must never record one of our own themes as the pre-install
    # theme. An upgrade can find an owned theme selected; uninstall would then
    # warn that it is missing when the folder is merely ours.
    if ($originalCurrentTheme -and $oldThemeNames -contains $originalCurrentTheme) {
        $originalCurrentTheme = 'base'
    }

    # Durable first-install snapshot. The transaction removes it again if this
    # attempt fails, so a failed install cannot poison a later full restore.
    if (-not (Test-Path -LiteralPath $transaction.OriginalConfig -PathType Leaf)) {
        Copy-Item -LiteralPath $config -Destination $transaction.OriginalConfig -Force
        [pscustomobject]@{
            app       = 'SpiceForge'
            config    = $transaction.OriginalConfig
            backup    = $backupDir
            createdAt = (Get-Date).ToString('o')
            version   = $AppVersion
        } | ConvertTo-Json -Depth 2 | Set-Content -LiteralPath $transaction.OriginalMarker -Encoding UTF8
        $transaction.OriginalConfigCreated = $true
        Save-TransactionState -Transaction $transaction
        Write-Host "Original config: $($transaction.OriginalConfig)"
    }

    if (Test-Path -LiteralPath $transaction.AppTarget) {
        Remove-Item -LiteralPath $transaction.AppTarget -Recurse -Force
    }
    Copy-Item -LiteralPath $appSource -Destination $transaction.AppTarget -Recurse -Force
    Write-Host "App:            $($transaction.AppTarget)"

    Copy-Item -LiteralPath $extensionSource -Destination $transaction.ExtensionTarget -Force
    Write-Host "Extension:      $($transaction.ExtensionTarget)"

    $newThemeHashes = [ordered]@{}
    if (Test-Path -LiteralPath $themeSource -PathType Container) {
        foreach ($folder in @(Get-ChildItem -LiteralPath $themeSource -Directory | Sort-Object Name)) {
            $target = Join-Path $themesDir $folder.Name
            $owned = $false
            if ($oldManifest -and $oldManifest.themes) {
                $oldTheme = $oldManifest.themes.PSObject.Properties[$folder.Name]
                if ($oldTheme -and $oldTheme.Value -and $oldTheme.Value.files) {
                    $owned = Test-ThemeFileHashes -ThemePath $target -Expected $oldTheme.Value.files
                }
            }
            if ((Test-Path -LiteralPath $target) -and -not $owned) {
                Write-Warning "Leaving existing theme folder '$($folder.Name)' in place because it is not an unmodified SpiceForge-owned theme. SpiceForge will not silently delete or overwrite it."
                continue
            }
            if (Test-Path -LiteralPath $target) {
                Remove-Item -LiteralPath $target -Recurse -Force
            }
            Copy-Item -LiteralPath $folder.FullName -Destination $target -Recurse -Force
            $newThemeHashes[$folder.Name] = [ordered]@{ files = Get-ThemeFileHashes -ThemePath $target }
        }
        Write-Host "Themes:         $($newThemeHashes.Count) native exports installed"
    }

    # Remove only old themes this install owns and that are still byte-for-byte
    # unchanged. A user edit or an unrelated folder is left alone.
    foreach ($oldName in $oldThemeNames) {
        if ($payloadThemes -contains $oldName) { continue }
        $target = Join-Path $themesDir $oldName
        $oldTheme = $oldManifest.themes.PSObject.Properties[$oldName]
        if ($oldTheme -and $oldTheme.Value -and $oldTheme.Value.files -and (Test-ThemeFileHashes -ThemePath $target -Expected $oldTheme.Value.files)) {
            Remove-Item -LiteralPath $target -Recurse -Force
            Write-Host "Removed retired SpiceForge theme $oldName"
        } elseif (Test-Path -LiteralPath $target) {
            Write-Warning "Leaving retired theme folder '$oldName' because it was modified or is not owned by this installation."
        }
    }

    Add-SpicetifyArrayItem -ConfigPath $config -CliPath $cli -Key 'custom_apps' -Item 'spiceforge'
    Add-SpicetifyArrayItem -ConfigPath $config -CliPath $cli -Key 'extensions' -Item 'spiceforge.js'
    Write-Host 'Registered SpiceForge in custom_apps and extensions.'

    $ownership = [ordered]@{
        schemaVersion        = 1
        app                  = 'SpiceForge'
        version              = $AppVersion
        installedAt          = (Get-Date).ToString('o')
        customApp            = 'spiceforge'
        extension            = 'spiceforge.js'
        originalCurrentTheme = $originalCurrentTheme
        originalCustomApps   = $originalCustomApps
        originalExtensions   = $originalExtensions
        backup               = $backupDir
        themes               = $newThemeHashes
    }
    $ownership | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $ownershipPath -Encoding UTF8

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
        Complete-SpiceForgeTransaction -Transaction $transaction
        Write-Warning 'SpiceForge was installed, but Spotify is running so the patch was not applied.'
        Write-Host 'Quit Spotify from the tray icon, then run: spicetify apply'
        $exitCode = 2
    } else {
        Complete-SpiceForgeTransaction -Transaction $transaction
        Write-Host ''
        Write-Host 'SpiceForge is active. Start Spotify and click the paintbrush in the top bar,'
        Write-Host 'or open SpiceForge from the sidebar.'
        $exitCode = 0
    }
} catch {
    Write-Host ''
    Write-Host "ERROR: $($_.Exception.Message)" -ForegroundColor Red
    $rollbackOk = $false
    if ($transaction) {
        try {
            Restore-SpiceForgeTransaction -Root $transaction.Root -KeepRecoveryData
            $rollbackOk = $true
            Write-Host 'Rollback complete.'
        } catch {
            Write-Host "ROLLBACK FAILED: $($_.Exception.Message)" -ForegroundColor Red
            Write-Host "The recovery data is still in $($transaction.Root). Run activate.ps1 again to retry the rollback."
        }
    }
    if ($rollbackOk -and $cli -and $config) {
        try {
            Write-Host 'Re-applying the restored Spicetify state...'
            $rollbackApply = Invoke-SpicetifyApply -CliPath $cli
            if ($rollbackApply -eq 2) {
                Write-Host 'Quit Spotify completely, then run: spicetify apply' -ForegroundColor Yellow
                Write-Host "Recovery data kept at $($transaction.Root)" -ForegroundColor Yellow
            } else {
                Remove-SpicePathIfPresent -Path $transaction.Root
            }
        } catch {
            Write-Host "The previous files were restored, but re-applying them failed: $($_.Exception.Message)" -ForegroundColor Yellow
            Write-Host 'Quit Spotify completely, then run: spicetify apply' -ForegroundColor Yellow
            Write-Host "Recovery data kept at $($transaction.Root)" -ForegroundColor Yellow
        }
    }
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
