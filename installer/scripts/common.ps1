# Shared helpers for SpiceForge installer scripts.
# Windows PowerShell 5.1 compatible. Keep this file ASCII-only.

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function Find-SpotifyExe {
    $candidates = New-Object System.Collections.Generic.List[string]
    if ($env:APPDATA) {
        $candidates.Add((Join-Path $env:APPDATA 'Spotify\Spotify.exe'))
    }
    if ($env:LOCALAPPDATA) {
        $candidates.Add((Join-Path $env:LOCALAPPDATA 'Spotify\Spotify.exe'))
        $candidates.Add((Join-Path $env:LOCALAPPDATA 'Microsoft\WindowsApps\Spotify.exe'))
    }
    if ($env:PROGRAMFILES) {
        $candidates.Add((Join-Path $env:PROGRAMFILES 'Spotify\Spotify.exe'))
    }

    foreach ($path in $candidates) {
        if (Test-Path -LiteralPath $path -PathType Leaf) {
            return $path
        }
    }

    $uninstallKeys = @(
        'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Spotify',
        'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\Spotify',
        'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\Spotify'
    )
    foreach ($key in $uninstallKeys) {
        try {
            $location = (Get-ItemProperty -Path $key -Name InstallLocation -ErrorAction Stop).InstallLocation
            if ($location) {
                $exe = Join-Path $location 'Spotify.exe'
                if (Test-Path -LiteralPath $exe -PathType Leaf) {
                    return $exe
                }
            }
        } catch {
            # Key does not exist on this machine.
        }
    }

    $command = Get-Command 'Spotify.exe' -ErrorAction SilentlyContinue
    if ($command -and $command.Source -and (Test-Path -LiteralPath $command.Source -PathType Leaf)) {
        return $command.Source
    }
    return $null
}

function Find-SpicetifyCli {
    $candidates = New-Object System.Collections.Generic.List[string]
    if ($env:LOCALAPPDATA) {
        $candidates.Add((Join-Path $env:LOCALAPPDATA 'Spicetify\spicetify.exe'))
        $candidates.Add((Join-Path $env:LOCALAPPDATA 'Programs\Spicetify\spicetify.exe'))
    }
    if ($env:APPDATA) {
        $candidates.Add((Join-Path $env:APPDATA 'spicetify\spicetify.exe'))
    }

    foreach ($path in $candidates) {
        if (Test-Path -LiteralPath $path -PathType Leaf) {
            return $path
        }
    }

    $command = Get-Command 'spicetify.exe' -ErrorAction SilentlyContinue
    if ($command -and $command.Source -and (Test-Path -LiteralPath $command.Source -PathType Leaf)) {
        return $command.Source
    }
    return $null
}

function Get-SpicetifyConfigPath {
    if (-not $env:APPDATA) {
        return $null
    }
    $path = Join-Path $env:APPDATA 'spicetify\config-xpui.ini'
    if (Test-Path -LiteralPath $path -PathType Leaf) {
        return $path
    }
    return $null
}

function Get-IniValue {
    param(
        [Parameter(Mandatory = $true)][string]$ConfigPath,
        [Parameter(Mandatory = $true)][string]$Key
    )
    $section = ''
    foreach ($line in [System.IO.File]::ReadAllLines($ConfigPath)) {
        if ($line -match '^\s*\[(?<name>[^\]]+)\]') {
            $section = $Matches['name']
            continue
        }
        if ($section -eq 'Setting' -and $line -match ('^\s*' + [regex]::Escape($Key) + '\s*=\s*(?<value>.*)$')) {
            return $Matches['value'].Trim()
        }
    }
    return ''
}

function Update-IniListKey {
    param(
        [Parameter(Mandatory = $true)][string]$ConfigPath,
        [Parameter(Mandatory = $true)][string]$Key,
        [string]$Item = '',
        [switch]$Remove
    )

    if (-not $Remove -and [string]::IsNullOrWhiteSpace($Item)) {
        throw 'Update-IniListKey needs an item when adding.'
    }

    $bytes = [System.IO.File]::ReadAllBytes($ConfigPath)
    $hasBom = $bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF
    $text = [System.IO.File]::ReadAllText($ConfigPath)
    $newline = if ($text.Contains("`r`n")) { "`r`n" } else { "`n" }
    $lines = New-Object System.Collections.Generic.List[string]
    foreach ($line in ($text -split "`r?`n")) {
        $lines.Add($line)
    }

    $pattern = '^\s*' + [regex]::Escape($Key) + '\s*=\s*(?<value>.*)$'
    $section = ''
    $found = $false
    $settingEnd = -1

    for ($index = 0; $index -lt $lines.Count; $index++) {
        $line = $lines[$index]
        if ($line -match '^\s*\[(?<name>[^\]]+)\]') {
            if ($section -eq 'Setting' -and $settingEnd -lt 0) {
                $settingEnd = $index
            }
            $section = $Matches['name']
            continue
        }
        if ($section -ne 'Setting') {
            continue
        }
        if ($line -match $pattern) {
            $found = $true
            $equals = $line.IndexOf('=')
            $prefix = $line.Substring(0, $equals + 1)
            $raw = $Matches['value'].Trim()
            $items = @()
            if ($raw) {
                $items = @($raw -split '\|' | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne '' })
            }
            $baseName = [System.IO.Path]::GetFileNameWithoutExtension($Item)
            $items = @($items | Where-Object { $_ -ne $Item -and $_ -ne $baseName })
            if (-not $Remove) {
                $items = @($items + $Item)
            }
            $unique = @($items | Select-Object -Unique)
            $lines[$index] = $prefix + ' ' + ($unique -join '|')
            if ($Remove -and $unique.Count -eq 0) {
                $lines[$index] = $prefix + ' '
            }
            break
        }
    }

    if (-not $found -and -not $Remove) {
        $insertAt = -1
        if ($settingEnd -ge 0) {
            $insertAt = $settingEnd
        } else {
            for ($index = 0; $index -lt $lines.Count; $index++) {
                if ($lines[$index] -match '^\s*\[Setting\]') {
                    $insertAt = $index + 1
                    break
                }
            }
        }
        if ($insertAt -lt 0) {
            $lines.Add('[Setting]')
            $lines.Add($Key + ' = ' + $Item)
        } else {
            $lines.Insert($insertAt, $Key + ' = ' + $Item)
        }
    }

    $encoding = New-Object System.Text.UTF8Encoding($hasBom)
    [System.IO.File]::WriteAllText($ConfigPath, ($lines -join $newline), $encoding)
}

function Backup-SpicetifyConfig {
    param(
        [Parameter(Mandatory = $true)][string]$ConfigPath,
        [string]$Reason = 'install'
    )
    $stamp = (Get-Date).ToString('yyyyMMdd-HHmmss')
    $root = Join-Path (Split-Path -Parent $ConfigPath) 'spiceforge-backup'
    $directory = Join-Path $root $stamp
    if (Test-Path -LiteralPath $directory) {
        $directory = Join-Path $root ($stamp + '-' + (Get-Random -Minimum 1000 -Maximum 9999))
    }
    New-Item -ItemType Directory -Path $directory -Force | Out-Null
    Copy-Item -LiteralPath $ConfigPath -Destination (Join-Path $directory 'config-xpui.ini') -Force
    Set-Content -LiteralPath (Join-Path $directory 'reason.txt') -Value $Reason -Encoding ASCII

    # Keep the ten most recent backups; never delete anything newer.
    $backups = @(Get-ChildItem -LiteralPath $root -Directory | Sort-Object Name -Descending)
    if ($backups.Count -gt 10) {
        $backups | Select-Object -Skip 10 | ForEach-Object {
            try {
                Remove-Item -LiteralPath $_.FullName -Recurse -Force
            } catch {
                Write-Warning "Could not prune old backup $($_.FullName)"
            }
        }
    }
    return $directory
}

function Test-SpotifyRunning {
    return [bool](Get-Process -Name 'Spotify' -ErrorAction SilentlyContinue)
}

function Invoke-SpicetifyApply {
    param([Parameter(Mandatory = $true)][string]$CliPath)

    if (Test-SpotifyRunning) {
        Write-Warning 'Spotify is running. Spicetify cannot patch a running client.'
        return 2
    }

    & $CliPath apply 2>&1 | ForEach-Object { Write-Host $_ }
    if ($LASTEXITCODE -ne 0) {
        throw "spicetify apply failed with exit code $LASTEXITCODE. Close Spotify completely (including the tray icon), then run 'spicetify apply' in a terminal."
    }
    return 0
}

function Start-SpiceForgeLog {
    param(
        [string]$LogDir = '',
        [Parameter(Mandatory = $true)][string]$Name
    )
    if ([string]::IsNullOrWhiteSpace($LogDir)) {
        $LogDir = Join-Path $env:TEMP 'SpiceForge'
    }
    New-Item -ItemType Directory -Path $LogDir -Force | Out-Null
    $path = Join-Path $LogDir $Name
    try {
        Start-Transcript -Path $path -Append | Out-Null
    } catch {
        Write-Warning "Could not start a transcript at $path"
    }
    return $path
}
