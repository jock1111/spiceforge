# Removes SpiceForge from Spicetify and re-applies the client.
#
# Default: surgically removes SpiceForge's entries and files, keeping every
# other Spicetify setting you changed since installing.
# -Full  : also restores the config snapshot recorded at first install.
#
# Exit codes: 0 done, 1 failed, 2 files removed but "spicetify apply" was
# skipped because Spotify is running.

[CmdletBinding()]
param(
    [string]$LogDir = '',
    [switch]$Full
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'common.ps1')

$logPath = Start-SpiceForgeLog -LogDir $LogDir -Name 'restore.log'
$exitCode = 0

try {
    Write-Host 'SpiceForge removal'
    Write-Host ''

    $config = Get-SpicetifyConfigPath
    $cli = Find-SpicetifyCli

    $spicetifyDir = ''
    $originalConfig = ''
    $markerPath = ''
    if ($config) {
        $spicetifyDir = Split-Path -Parent $config
        $originalConfig = Join-Path $spicetifyDir 'spiceforge-original.ini'
        $markerPath = Join-Path $spicetifyDir 'spiceforge-original.json'
    }

    if ($Full -and $config) {
        $backupRoot = Join-Path $spicetifyDir 'spiceforge-backup'
        $restoreFile = ''

        # The durable snapshot outside the backup folder is authoritative.
        if (Test-Path -LiteralPath $originalConfig -PathType Leaf) {
            $restoreFile = $originalConfig
        } elseif (Test-Path -LiteralPath $markerPath -PathType Leaf) {
            try {
                $marker = Get-Content -LiteralPath $markerPath -Raw | ConvertFrom-Json
                if ($marker.config -and (Test-Path -LiteralPath ([string]$marker.config) -PathType Leaf)) {
                    $restoreFile = [string]$marker.config
                } elseif ($marker.backup) {
                    $backupConfig = Join-Path ([string]$marker.backup) 'config-xpui.ini'
                    if (Test-Path -LiteralPath $backupConfig -PathType Leaf) { $restoreFile = $backupConfig }
                }
            } catch {
                Write-Warning "Could not read the install-time snapshot pointer: $markerPath"
            }
        }

        if (-not $restoreFile -and (Test-Path -LiteralPath $backupRoot -PathType Container)) {
            # Old installations only have the pruned backup folder. The oldest
            # install backup is the closest available original, never the newest
            # (updates and restores add newer snapshots containing SpiceForge).
            $candidates = @(Get-ChildItem -LiteralPath $backupRoot -Directory |
                Where-Object {
                    (Test-Path -LiteralPath (Join-Path $_.FullName 'config-xpui.ini') -PathType Leaf) -and
                    ((Get-Content -LiteralPath (Join-Path $_.FullName 'reason.txt') -ErrorAction SilentlyContinue) -eq 'install')
                } |
                Sort-Object Name)
            if ($candidates.Count -gt 0) {
                $restoreFile = Join-Path $candidates[0].FullName 'config-xpui.ini'
            }
        }

        if ($restoreFile) {
            $safety = Backup-SpicetifyConfig -ConfigPath $config -Reason 'pre-restore'
            Copy-Item -LiteralPath $restoreFile -Destination $config -Force
            Write-Host "Restored original config: $restoreFile"
            Write-Host "Previous config saved:    $safety"
        } else {
            Write-Warning 'No install-time config snapshot was found; keeping the current Spicetify settings.'
        }
    }

    if ($config) {
        # Safe in both modes: a full restore may predate an update and still
        # contain SpiceForge's own entries.
        Update-IniListKey -ConfigPath $config -Key 'custom_apps' -Item 'spiceforge' -Remove
        Update-IniListKey -ConfigPath $config -Key 'extensions' -Item 'spiceforge.js' -Remove
        Write-Host 'Removed SpiceForge from custom_apps and extensions.'
    }

    if ($env:APPDATA) {
        $settingsDir = Join-Path $env:APPDATA 'spicetify'
        $appTarget = Join-Path $settingsDir 'CustomApps\spiceforge'
        $extensionTarget = Join-Path $settingsDir 'Extensions\spiceforge.js'
        $themesDir = Join-Path $settingsDir 'Themes'

        if (Test-Path -LiteralPath $appTarget) {
            Remove-Item -LiteralPath $appTarget -Recurse -Force
            Write-Host "Removed $appTarget"
        }
        if (Test-Path -LiteralPath $extensionTarget) {
            Remove-Item -LiteralPath $extensionTarget -Force
            Write-Host "Removed $extensionTarget"
        }
        if (Test-Path -LiteralPath $themesDir -PathType Container) {
            Get-ChildItem -LiteralPath $themesDir -Directory |
                Where-Object { $_.Name -like 'spiceforge-*' } |
                ForEach-Object {
                    Remove-Item -LiteralPath $_.FullName -Recurse -Force
                    Write-Host "Removed theme $($_.Name)"
                }
        }
    }

    # SpiceForge is being removed, so the next install must pin a fresh
    # original instead of reusing this installation's snapshot.
    foreach ($snapshot in @($originalConfig, $markerPath)) {
        if ($snapshot -and (Test-Path -LiteralPath $snapshot -PathType Leaf)) {
            Remove-Item -LiteralPath $snapshot -Force
            Write-Host "Removed install snapshot $snapshot"
        }
    }

    if ($cli -and $config) {
        $applyCode = Invoke-SpicetifyApply -CliPath $cli
        if ($applyCode -eq 2) {
            Write-Warning 'SpiceForge files were removed, but Spotify is running so the patch was not refreshed.'
            Write-Host 'Quit Spotify from the tray icon, then run: spicetify apply'
            $exitCode = 2
        } else {
            Write-Host 'Spotify is back to your other Spicetify settings.'
        }
    } else {
        Write-Warning 'Spicetify CLI or config not found; files were removed but Spotify was not re-patched.'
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
