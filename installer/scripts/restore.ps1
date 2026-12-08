# Removes SpiceForge from Spicetify and re-applies the client.
#
# Default: surgically removes only SpiceForge's entries and owned files,
# keeping every other Spicetify setting you changed since installing.
# -Full  : also restores the config snapshot recorded at first install.
#
# Recovery snapshots and the ownership manifest are kept until "spicetify
# apply" succeeds, so a failed/skipped restore can be retried safely.
#
# Exit codes: 0 done, 1 failed, 2 files/config removed but "spicetify apply"
# was skipped (Spotify running or CLI unavailable).

[CmdletBinding()]
param(
    [string]$LogDir = '',
    [switch]$Full
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'common.ps1')

$logPath = Start-SpiceForgeLog -LogDir $LogDir -Name 'restore.log'
$exitCode = 0

function Restore-IncompleteInstall {
    param([Parameter(Mandatory = $true)][string]$Root)
    $statePath = Join-Path $Root 'state.json'
    if (-not (Test-Path -LiteralPath $statePath -PathType Leaf)) {
        # No target was changed until the state file was written; discard the
        # half-written snapshot rather than blocking uninstall forever.
        Write-Warning "Discarding an incomplete transaction with no state file: $Root"
        Remove-SpicePathIfPresent -Path $Root
        return
    }
    Write-Warning 'Recovering the previous interrupted SpiceForge installation before removing it.'
    Restore-SpiceForgeTransaction -Root $Root
}

try {
    Write-Host 'SpiceForge removal'
    Write-Host ''

    $config = Get-SpicetifyConfigPath
    $cli = Find-SpicetifyCli
    $settingsDir = if ($config) {
        Split-Path -Parent $config
    } elseif ($env:APPDATA) {
        Join-Path $env:APPDATA 'spicetify'
    } else {
        ''
    }

    if ($settingsDir) {
        $transactionRoot = Join-Path $settingsDir 'spiceforge-transaction'
        if (Test-Path -LiteralPath $transactionRoot -PathType Container) {
            Restore-IncompleteInstall -Root $transactionRoot
            $config = Get-SpicetifyConfigPath
        }
    }

    $themesRoot = if ($settingsDir) { Join-Path $settingsDir 'Themes' } else { '' }
    $ownershipPath = if ($settingsDir) { Join-Path $settingsDir 'spiceforge-ownership.json' } else { '' }
    $manifest = $null
    if ($ownershipPath -and (Test-Path -LiteralPath $ownershipPath -PathType Leaf)) {
        try {
            $manifest = Get-Content -LiteralPath $ownershipPath -Raw | ConvertFrom-Json
        } catch {
            Write-Warning "Could not read the ownership manifest at $ownershipPath; no theme folders will be removed automatically."
        }
    }
    $ownedThemes = @()
    if ($manifest -and $manifest.themes) {
        $ownedThemes = @(Get-SpiceOwnedThemeNames -Manifest $manifest)
    }

    $originalConfig = if ($settingsDir) { Join-Path $settingsDir 'spiceforge-original.ini' } else { '' }
    $markerPath = if ($settingsDir) { Join-Path $settingsDir 'spiceforge-original.json' } else { '' }

    if ($Full -and $config) {
        if (Test-Path -LiteralPath $originalConfig -PathType Leaf) {
            $safety = Backup-SpicetifyConfig -ConfigPath $config -Reason 'pre-restore'
            Copy-Item -LiteralPath $originalConfig -Destination $config -Force
            Write-Host "Restored original config: $originalConfig"
            Write-Host "Previous config saved:    $safety"
        } else {
            Write-Warning 'No install-time config snapshot was found; keeping the current Spicetify settings.'
        }
    }

    if ($config) {
        # If the selected theme is one of ours, leave the user on their previous
        # theme (or Spicetify's base theme) before deleting the folder.
        $currentTheme = Get-IniValue -ConfigPath $config -Key 'current_theme' -Section 'Setting'
        $isOwnedCurrent = $ownedThemes -contains $currentTheme
        if (-not $isOwnedCurrent -and $currentTheme -like 'spiceforge-*') {
            $isOwnedCurrent = $true
        }
        if ($isOwnedCurrent) {
            $fallback = 'base'
            if ($manifest -and $manifest.originalCurrentTheme) {
                $candidate = [string]$manifest.originalCurrentTheme
                if ($candidate -and -not (Test-SpiceThemeDirectoryName -Name $candidate)) {
                    Write-Warning "Ignoring invalid recorded pre-install theme '$candidate'; using Spicetify's base theme."
                    $candidate = ''
                }
                $candidateDir = if ($themesRoot -and $candidate) { Join-Path $themesRoot $candidate } else { '' }
                $candidateExists = $candidate -eq 'base' -or (
                    $candidateDir -and
                    (Test-Path -LiteralPath $candidateDir -PathType Container) -and
                    (Test-Path -LiteralPath (Join-Path $candidateDir 'color.ini') -PathType Leaf)
                )
                if ($candidate -and $ownedThemes -notcontains $candidate -and $candidateExists) {
                    $fallback = $candidate
                } elseif ($candidate -and $ownedThemes -contains $candidate) {
                    Write-Warning "Ignoring recorded pre-install theme '$candidate' because it belongs to SpiceForge; using Spicetify's base theme."
                } elseif ($candidate) {
                    Write-Warning "The recorded pre-install theme '$candidate' was not found; using Spicetify's base theme."
                }
            }
            Set-SpicetifyConfigValue -ConfigPath $config -CliPath $cli -Key 'current_theme' -Value $fallback
            Write-Host "Selected theme was $currentTheme; switched to $fallback before removal."
        }

        Remove-SpicetifyArrayItem -ConfigPath $config -CliPath $cli -Key 'custom_apps' -Item 'spiceforge'
        Remove-SpicetifyArrayItem -ConfigPath $config -CliPath $cli -Key 'extensions' -Item 'spiceforge.js'
        Write-Host 'Removed SpiceForge from custom_apps and extensions.'
    }

    if ($settingsDir) {
        $appTarget = Join-Path $settingsDir 'CustomApps\spiceforge'
        $extensionTarget = Join-Path $settingsDir 'Extensions\spiceforge.js'
        $themesDir = Join-Path $settingsDir 'Themes'

        if (Test-Path -LiteralPath $appTarget) {
            Remove-SpicePathIfPresent -Path $appTarget
            Write-Host "Removed $appTarget"
        }
        if (Test-Path -LiteralPath $extensionTarget) {
            Remove-SpicePathIfPresent -Path $extensionTarget
            Write-Host "Removed $extensionTarget"
        }

        if (Test-Path -LiteralPath $themesDir -PathType Container) {
            if ($ownedThemes.Count -eq 0) {
                $legacyThemes = @(Get-ChildItem -LiteralPath $themesDir -Directory | Where-Object { $_.Name -like 'spiceforge-*' })
                if ($legacyThemes.Count -gt 0) {
                    Write-Warning 'No ownership manifest was found. SpiceForge did not delete any theme folders; remove only the SpiceForge folders you recognize if you want them gone.'
                }
            } else {
                foreach ($name in $ownedThemes) {
                    $target = Join-Path $themesDir $name
                    $entry = $manifest.themes.PSObject.Properties[$name]
                    if (-not (Test-Path -LiteralPath $target)) { continue }
                    if ($entry -and $entry.Value -and $entry.Value.files -and (Test-ThemeFileHashes -ThemePath $target -Expected $entry.Value.files)) {
                        Remove-SpicePathIfPresent -Path $target
                        Write-Host "Removed theme $name"
                    } else {
                        Write-Warning "Leaving theme '$name' in place because it was modified after installation."
                    }
                }
            }
        }
    }

    if ($cli -and $config) {
        $applyCode = Invoke-SpicetifyApply -CliPath $cli
        if ($applyCode -eq 2) {
            Write-Warning 'SpiceForge files were removed, but Spotify is running so the patch was not refreshed.'
            Write-Host 'Recovery snapshots were kept. Quit Spotify from the tray icon, then run: spicetify apply'
            $exitCode = 2
        } else {
            Remove-SpicePathIfPresent -Path $ownershipPath
            Remove-SpicePathIfPresent -Path $originalConfig
            Remove-SpicePathIfPresent -Path $markerPath
            Write-Host 'Spotify is back to your other Spicetify settings.'
        }
    } else {
        Write-Warning 'Spicetify CLI or config not found; files were removed but Spotify was not re-patched. Recovery snapshots were kept.'
        $exitCode = 2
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
