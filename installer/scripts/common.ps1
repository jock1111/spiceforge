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
    # Test harnesses can point at a mock CLI without touching a real install.
    if ($env:SPICEFORGE_SPICETIFY_CLI) {
        if (Test-Path -LiteralPath $env:SPICEFORGE_SPICETIFY_CLI -PathType Leaf) {
            return (Resolve-Path -LiteralPath $env:SPICEFORGE_SPICETIFY_CLI).Path
        }
        throw "SPICEFORGE_SPICETIFY_CLI points to a missing file: $env:SPICEFORGE_SPICETIFY_CLI"
    }

    $candidates = New-Object System.Collections.Generic.List[string]
    if ($env:LOCALAPPDATA) {
        foreach ($name in @('spicetify.exe', 'spicetify.cmd', 'spicetify.bat')) {
            $candidates.Add((Join-Path $env:LOCALAPPDATA ('Spicetify\' + $name)))
            $candidates.Add((Join-Path $env:LOCALAPPDATA ('Programs\Spicetify\' + $name)))
        }
    }
    if ($env:APPDATA) {
        foreach ($name in @('spicetify.exe', 'spicetify.cmd', 'spicetify.bat')) {
            $candidates.Add((Join-Path $env:APPDATA ('spicetify\' + $name)))
        }
    }

    foreach ($path in $candidates) {
        if (Test-Path -LiteralPath $path -PathType Leaf) {
            return $path
        }
    }

    foreach ($name in @('spicetify', 'spicetify.exe', 'spicetify.cmd', 'spicetify.bat')) {
        $command = Get-Command $name -ErrorAction SilentlyContinue
        if ($command -and $command.Source -and (Test-Path -LiteralPath $command.Source -PathType Leaf)) {
            return $command.Source
        }
    }
    return $null
}

function Stop-SpiceProcessTree {
    param([System.Diagnostics.Process]$Process)
    if (-not $Process) { return }
    # Killing an exited process throws, and the taskkill fallback would then
    # target a PID the operating system may already have recycled. There is
    # nothing left to stop.
    try { if ($Process.HasExited) { return } } catch { return }
    $processId = $Process.Id
    # A .cmd shim starts PowerShell as a child. Process.Kill() only ends the
    # shim, leaving that child (and its file handles) alive, so end the tree.
    # PowerShell 7 has the native tree overload; Windows PowerShell 5.1 does
    # not, so fall back to taskkill there before killing the direct process.
    try {
        $Process.Kill($true)
    } catch {
        try {
            if (-not $Process.HasExited) { & taskkill.exe /PID $processId /T /F 2>$null | Out-Null }
        } catch { }
        try { if (-not $Process.HasExited) { $Process.Kill() } } catch { }
    }
    try { [void]$Process.WaitForExit(5000) } catch { }
}

function Invoke-SpiceCli {
    param(
        [Parameter(Mandatory = $true)][string]$CliPath,
        [string[]]$Arguments = @(),
        [int]$TimeoutSeconds = 120
    )

    $quote = {
        param([string]$value)
        return '"' + ($value -replace '"', '\"') + '"'
    }
    $info = New-Object System.Diagnostics.ProcessStartInfo
    $info.UseShellExecute = $false
    $info.RedirectStandardOutput = $true
    $info.RedirectStandardError = $true
    $info.CreateNoWindow = $true

    if ($CliPath -match '\.ps1$') {
        # Test harnesses use a PowerShell mock. Launch it as a child process so
        # exit codes and stream capture match a real CLI instead of dot-sourcing.
        $hostName = if ($PSVersionTable.PSEdition -eq 'Core') { 'pwsh.exe' } else { 'powershell.exe' }
        $hostPath = Join-Path $PSHOME $hostName
        if (-not (Test-Path -LiteralPath $hostPath -PathType Leaf)) {
            $hostPath = (Get-Process -Id $PID).Path
        }
        $info.FileName = $hostPath
        $argLine = (@($Arguments | ForEach-Object { & $quote $_ }) -join ' ')
        $info.Arguments = '-NoProfile -NonInteractive -ExecutionPolicy Bypass -File "' + $CliPath + '" ' + $argLine
    } elseif ($CliPath -match '\.(cmd|bat)$') {
        # Windows PowerShell cannot launch a batch shim directly with reliable
        # output capture. cmd.exe also gives the mock/real .cmd the normal
        # console semantics. This is what makes the test double a real child
        # process instead of a dot-sourced script.
        $info.FileName = if ($env:ComSpec) { $env:ComSpec } else { 'cmd.exe' }
        $argLine = (@($Arguments | ForEach-Object { & $quote $_ }) -join ' ')
        $info.Arguments = '/d /s /c ""' + $CliPath + '" ' + $argLine + '"'
    } else {
        $info.FileName = $CliPath
        $info.Arguments = (@($Arguments | ForEach-Object { & $quote $_ }) -join ' ')
    }

    $process = $null
    try {
        $process = [System.Diagnostics.Process]::Start($info)
        if (-not $process) {
            throw "Could not start the Spicetify CLI at $CliPath."
        }
        # Read both pipes concurrently. Reading one to completion first
        # deadlocks when the child fills the other pipe buffer.
        $stdoutTask = $process.StandardOutput.ReadToEndAsync()
        $stderrTask = $process.StandardError.ReadToEndAsync()
        $timeoutMs = [Math]::Max(1, $TimeoutSeconds) * 1000
        if (-not $process.WaitForExit($timeoutMs)) {
            Stop-SpiceProcessTree -Process $process
            throw "The Spicetify CLI did not finish within $TimeoutSeconds seconds. Close Spotify and retry."
        }
        # The root process may exit while a descendant still holds the
        # redirected pipes open (for example a .cmd shim that detaches its
        # child). Waiting without a bound there would hang the installer
        # forever, so cap the drain and treat a stuck pipe as a timeout.
        $streams = [System.Threading.Tasks.Task[]]@($stdoutTask, $stderrTask)
        $drained = $false
        $streamFaulted = $false
        try {
            $drained = [System.Threading.Tasks.Task]::WaitAll($streams, [TimeSpan]::FromSeconds(5))
        } catch {
            $streamFaulted = $true
        }
        if ($streamFaulted) {
            throw "The Spicetify CLI output streams failed to close after it exited. Close Spotify and retry."
        }
        if (-not $drained) {
            # The root process is gone, so nothing here can identify the
            # descendant that still holds the pipes. Report it instead of
            # pretending the tree was stopped.
            throw "The Spicetify CLI exited but a child process kept its output streams open. Close Spotify and retry."
        }
        $stdout = $stdoutTask.GetAwaiter().GetResult()
        $stderr = $stderrTask.GetAwaiter().GetResult()
        $text = $stdout
        if ($stderr) {
            $text = $text + $stderr
        }
        return [pscustomobject]@{
            ExitCode = $process.ExitCode
            Text     = $text
        }
    } catch {
        if ($process) {
            Stop-SpiceProcessTree -Process $process
        }
        throw
    } finally {
        if ($process) { $process.Dispose() }
    }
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

function Remove-SpicePathIfPresent {
    param([string]$Path)
    if ($Path -and (Test-Path -LiteralPath $Path)) {
        Remove-Item -LiteralPath $Path -Recurse -Force
    }
}

function Test-SpiceThemeName {
    param([string]$Name)
    if ([string]::IsNullOrWhiteSpace($Name)) { return $false }
    if ($Name.Length -gt 64) { return $false }
    if ($Name -notmatch '^[A-Za-z0-9][A-Za-z0-9 ._-]*$') { return $false }
    if ($Name.Contains('..')) { return $false }
    return $true
}

function Test-SpiceThemeDirectoryName {
    param([string]$Name)
    # Theme folders are user-authored, so this accepts spaces, parentheses and
    # non-ASCII names. Only path syntax is rejected, which keeps the value from
    # resolving outside the Themes folder. Ownership manifest names stay on the
    # stricter Test-SpiceThemeName because SpiceForge generates those itself.
    if ([string]::IsNullOrWhiteSpace($Name)) { return $false }
    if ($Name.Length -gt 128) { return $false }
    if ($Name -eq '.' -or $Name -eq '..') { return $false }
    if ($Name -ne $Name.Trim()) { return $false }
    if ($Name -ne $Name.TrimEnd('.', ' ')) { return $false }
    if ($Name.IndexOfAny([System.IO.Path]::GetInvalidFileNameChars()) -ge 0) { return $false }
    if ($Name.IndexOfAny([char[]]@('/', '\')) -ge 0) { return $false }
    return $true
}

function Test-SpiceSamePath {
    param([string]$Left, [string]$Right)
    if (-not $Left -or -not $Right) { return $false }
    try {
        $leftPath = [System.IO.Path]::GetFullPath($Left).TrimEnd('\', '/')
        $rightPath = [System.IO.Path]::GetFullPath($Right).TrimEnd('\', '/')
        return [string]::Equals($leftPath, $rightPath, [System.StringComparison]::OrdinalIgnoreCase)
    } catch {
        return $false
    }
}

function Read-SpiceTransactionState {
    param([Parameter(Mandatory = $true)][string]$Root)

    $statePath = Join-Path $Root 'state.json'
    if (-not (Test-Path -LiteralPath $statePath -PathType Leaf)) {
        throw "An incomplete SpiceForge transaction is missing its state file: $statePath"
    }
    try {
        $state = Get-Content -LiteralPath $statePath -Raw | ConvertFrom-Json
    } catch {
        throw "The SpiceForge transaction state is unreadable: $statePath"
    }

    $required = @(
        'status', 'settingsDir', 'configPath', 'appTarget', 'extensionTarget',
        'themesDir', 'ownershipPath', 'originalConfig', 'originalMarker',
        'appExisted', 'extensionExisted', 'ownershipExisted', 'originalConfigCreated', 'themes'
    )
    foreach ($name in $required) {
        if (-not $state.PSObject.Properties[$name]) {
            throw "The SpiceForge transaction state is missing '$name'."
        }
    }
    if ($state.status -ne 'active' -and $state.status -ne 'committed') {
        throw "The SpiceForge transaction state has an unsupported status: $($state.status)"
    }

    $expectedSettings = Split-Path -Parent ([System.IO.Path]::GetFullPath($Root).TrimEnd('\', '/'))
    $expected = [ordered]@{
        settingsDir     = $expectedSettings
        configPath      = Join-Path $expectedSettings 'config-xpui.ini'
        appTarget       = Join-Path $expectedSettings 'CustomApps\spiceforge'
        extensionTarget = Join-Path $expectedSettings 'Extensions\spiceforge.js'
        themesDir       = Join-Path $expectedSettings 'Themes'
        ownershipPath   = Join-Path $expectedSettings 'spiceforge-ownership.json'
        originalConfig  = Join-Path $expectedSettings 'spiceforge-original.ini'
        originalMarker  = Join-Path $expectedSettings 'spiceforge-original.json'
    }
    foreach ($name in $expected.Keys) {
        if (-not (Test-SpiceSamePath ([string]$state.$name) $expected[$name])) {
            throw "The SpiceForge transaction state contains a path outside the Spicetify folder: $name"
        }
    }

    if ($state.themes) {
        foreach ($property in $state.themes.PSObject.Properties) {
            if (-not (Test-SpiceThemeName $property.Name)) {
                throw "The SpiceForge transaction state contains an invalid theme name: $($property.Name)"
            }
        }
    }
    return $state
}

function Restore-SpiceSnapshotFile {
    param(
        [Parameter(Mandatory = $true)][string]$Snapshot,
        [Parameter(Mandatory = $true)][string]$Target
    )
    if (-not (Test-Path -LiteralPath $Snapshot -PathType Leaf)) {
        throw "The transaction is missing a required file snapshot: $Snapshot"
    }
    $parent = Split-Path -Parent $Target
    New-Item -ItemType Directory -Path $parent -Force | Out-Null
    $staging = Join-Path $parent ('.spiceforge-restore-' + [guid]::NewGuid().ToString('N'))
    try {
        Copy-Item -LiteralPath $Snapshot -Destination $staging -Force
        Remove-SpicePathIfPresent -Path $Target
        Move-Item -LiteralPath $staging -Destination $Target -Force
    } catch {
        Remove-SpicePathIfPresent -Path $staging
        throw
    }
}

function Restore-SpiceSnapshotDirectory {
    param(
        [Parameter(Mandatory = $true)][string]$Snapshot,
        [Parameter(Mandatory = $true)][string]$Target
    )
    if (-not (Test-Path -LiteralPath $Snapshot -PathType Container)) {
        throw "The transaction is missing a required folder snapshot: $Snapshot"
    }
    $parent = Split-Path -Parent $Target
    New-Item -ItemType Directory -Path $parent -Force | Out-Null
    $staging = Join-Path $parent ('.spiceforge-restore-' + [guid]::NewGuid().ToString('N'))
    try {
        Copy-Item -LiteralPath $Snapshot -Destination $staging -Recurse -Force
        Remove-SpicePathIfPresent -Path $Target
        Move-Item -LiteralPath $staging -Destination $Target -Force
    } catch {
        Remove-SpicePathIfPresent -Path $staging
        throw
    }
}

function Restore-SpiceForgeTransaction {
    param(
        [Parameter(Mandatory = $true)][string]$Root,
        [switch]$KeepRecoveryData
    )

    $state = Read-SpiceTransactionState -Root $Root
    if ($state.status -eq 'committed') {
        # The installation succeeded; only cleanup was interrupted.
        Remove-SpicePathIfPresent -Path $Root
        return
    }

    # Validate every snapshot before removing or overwriting a live target.
    $configSnapshot = Join-Path $Root 'config-xpui.ini'
    if (-not (Test-Path -LiteralPath $configSnapshot -PathType Leaf)) {
        throw "The transaction is missing the previous config snapshot: $configSnapshot"
    }
    if ($state.appExisted -and -not (Test-Path -LiteralPath (Join-Path $Root 'app') -PathType Container)) {
        throw "The transaction is missing the previous app snapshot: $(Join-Path $Root 'app')"
    }
    if ($state.extensionExisted -and -not (Test-Path -LiteralPath (Join-Path $Root 'extension.js') -PathType Leaf)) {
        throw "The transaction is missing the previous extension snapshot: $(Join-Path $Root 'extension.js')"
    }
    if ($state.ownershipExisted -and -not (Test-Path -LiteralPath (Join-Path $Root 'ownership.json') -PathType Leaf)) {
        throw "The transaction is missing the previous ownership snapshot: $(Join-Path $Root 'ownership.json')"
    }
    if ($state.themes) {
        foreach ($property in $state.themes.PSObject.Properties) {
            if ([bool]$property.Value -and -not (Test-Path -LiteralPath (Join-Path (Join-Path $Root 'themes') $property.Name) -PathType Container)) {
                throw "The transaction is missing the previous theme snapshot: $($property.Name)"
            }
        }
    }

    Write-Host 'Restoring the SpiceForge state from the interrupted transaction...'
    Restore-SpiceSnapshotFile -Snapshot $configSnapshot -Target $state.configPath

    if ($state.appExisted) {
        Restore-SpiceSnapshotDirectory -Snapshot (Join-Path $Root 'app') -Target $state.appTarget
    } else {
        Remove-SpicePathIfPresent -Path $state.appTarget
    }

    if ($state.extensionExisted) {
        Restore-SpiceSnapshotFile -Snapshot (Join-Path $Root 'extension.js') -Target $state.extensionTarget
    } else {
        Remove-SpicePathIfPresent -Path $state.extensionTarget
    }

    if ($state.themes) {
        foreach ($property in $state.themes.PSObject.Properties) {
            $target = Join-Path $state.themesDir $property.Name
            if ([bool]$property.Value) {
                Restore-SpiceSnapshotDirectory -Snapshot (Join-Path (Join-Path $Root 'themes') $property.Name) -Target $target
            } else {
                Remove-SpicePathIfPresent -Path $target
            }
        }
    }

    if ($state.ownershipExisted) {
        Restore-SpiceSnapshotFile -Snapshot (Join-Path $Root 'ownership.json') -Target $state.ownershipPath
    } else {
        Remove-SpicePathIfPresent -Path $state.ownershipPath
    }

    if ($state.originalConfigCreated) {
        Remove-SpicePathIfPresent -Path $state.originalConfig
        Remove-SpicePathIfPresent -Path $state.originalMarker
    }

    if (-not $KeepRecoveryData) {
        Remove-SpicePathIfPresent -Path $Root
    }
    Write-Host 'Previous SpiceForge state restored.'
}

function Get-SpiceOwnedThemeNames {
    param($Manifest)
    $names = @()
    if (-not $Manifest -or -not $Manifest.themes) { return $names }
    foreach ($property in $Manifest.themes.PSObject.Properties) {
        if (Test-SpiceThemeName $property.Name) {
            $names += $property.Name
        } else {
            Write-Warning "Ignoring an invalid theme entry in the SpiceForge manifest: $($property.Name)"
        }
    }
    return $names
}

function Get-IniSectionValue {
    param(
        [Parameter(Mandatory = $true)][string]$ConfigPath,
        [Parameter(Mandatory = $true)][string]$Section,
        [Parameter(Mandatory = $true)][string]$Key
    )
    $currentSection = ''
    $pattern = '^\s*' + [regex]::Escape($Key) + '\s*=\s*(?<value>.*)$'
    foreach ($line in [System.IO.File]::ReadAllLines($ConfigPath)) {
        if ($line -match '^\s*\[(?<name>[^\]]+)\]') {
            $currentSection = $Matches['name']
            continue
        }
        if ($currentSection -eq $Section -and $line -match $pattern) {
            return $Matches['value'].Trim()
        }
    }
    return ''
}

function Get-IniValue {
    param(
        [Parameter(Mandatory = $true)][string]$ConfigPath,
        [Parameter(Mandatory = $true)][string]$Key,
        [string]$Section = 'AdditionalOptions'
    )

    $value = Get-IniSectionValue -ConfigPath $ConfigPath -Section $Section -Key $Key
    if ($value -eq '' -and $Section -eq 'AdditionalOptions') {
        # Repair older SpiceForge/Spicetify configs that placed array values in
        # [Setting]. The update path below moves them to [AdditionalOptions].
        $legacy = Get-IniSectionValue -ConfigPath $ConfigPath -Section 'Setting' -Key $Key
        if ($legacy -ne '') {
            return $legacy
        }
    }
    return $value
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
    $keyIndices = New-Object System.Collections.Generic.List[int]
    $targetItems = @()
    $legacyItems = @()

    for ($index = 0; $index -lt $lines.Count; $index++) {
        $line = $lines[$index]
        if ($line -match '^\s*\[(?<name>[^\]]+)\]') {
            $section = $Matches['name']
            continue
        }
        if (($section -eq 'AdditionalOptions' -or $section -eq 'Setting') -and $line -match $pattern) {
            $keyIndices.Add($index)
            $raw = $Matches['value'].Trim()
            if ($raw) {
                $parts = @($raw -split '\|' | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne '' })
                if ($section -eq 'AdditionalOptions') {
                    $targetItems = @($targetItems + $parts)
                } else {
                    $legacyItems = @($legacyItems + $parts)
                }
            }
        }
    }

    $items = @($targetItems + $legacyItems)
    if ($Remove) {
        $baseName = [System.IO.Path]::GetFileNameWithoutExtension($Item)
        $items = @($items | Where-Object { $_ -ne $Item -and $_ -ne $baseName })
    } else {
        $baseName = [System.IO.Path]::GetFileNameWithoutExtension($Item)
        $items = @($items | Where-Object { $_ -ne $Item -and $_ -ne $baseName })
        $items = @($items + $Item)
    }
    $unique = @($items | Select-Object -Unique)

    # Remove every old occurrence from both sections, including a value that
    # was historically written under [Setting]. This is the migration.
    foreach ($index in @($keyIndices | Sort-Object -Descending)) {
        $lines.RemoveAt($index)
    }

    $headerIndex = -1
    for ($index = 0; $index -lt $lines.Count; $index++) {
        if ($lines[$index] -match '^\s*\[AdditionalOptions\]\s*$') {
            $headerIndex = $index
            break
        }
    }

    if (-not $Remove -or $unique.Count -gt 0) {
        $value = $unique -join '|'
        if ($headerIndex -lt 0) {
            if ($lines.Count -gt 0 -and $lines[$lines.Count - 1] -ne '') {
                $lines.Add('')
            }
            $lines.Add('[AdditionalOptions]')
            $lines.Add($Key + ' = ' + $value)
        } else {
            $insertAt = $lines.Count
            for ($index = $headerIndex + 1; $index -lt $lines.Count; $index++) {
                if ($lines[$index] -match '^\s*\[[^\]]+\]') {
                    $insertAt = $index
                    break
                }
            }
            while ($insertAt -gt ($headerIndex + 1) -and $lines[$insertAt - 1] -eq '') {
                $insertAt -= 1
            }
            $lines.Insert($insertAt, $Key + ' = ' + $value)
        }
    }

    $encoding = New-Object System.Text.UTF8Encoding($hasBom)
    [System.IO.File]::WriteAllText($ConfigPath, ($lines -join $newline), $encoding)
}

function Set-IniValue {
    param(
        [Parameter(Mandatory = $true)][string]$ConfigPath,
        [Parameter(Mandatory = $true)][string]$Section,
        [Parameter(Mandatory = $true)][string]$Key,
        [Parameter(Mandatory = $true)][string]$Value
    )

    $bytes = [System.IO.File]::ReadAllBytes($ConfigPath)
    $hasBom = $bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF
    $text = [System.IO.File]::ReadAllText($ConfigPath)
    $newline = if ($text.Contains("`r`n")) { "`r`n" } else { "`n" }
    $lines = New-Object System.Collections.Generic.List[string]
    foreach ($line in ($text -split "`r?`n")) {
        $lines.Add($line)
    }

    $pattern = '^\s*' + [regex]::Escape($Key) + '\s*='
    $currentSection = ''
    $replaced = $false
    $headerIndex = -1
    for ($index = 0; $index -lt $lines.Count; $index++) {
        if ($lines[$index] -match '^\s*\[(?<name>[^\]]+)\]') {
            $currentSection = $Matches['name']
            if ($currentSection -eq $Section -and $headerIndex -lt 0) {
                $headerIndex = $index
            }
            continue
        }
        if ($currentSection -eq $Section -and $lines[$index] -match $pattern) {
            $lines[$index] = $Key + ' = ' + $Value
            $replaced = $true
            break
        }
    }

    if (-not $replaced) {
        if ($headerIndex -lt 0) {
            if ($lines.Count -gt 0 -and $lines[$lines.Count - 1] -ne '') {
                $lines.Add('')
            }
            $lines.Add('[' + $Section + ']')
            $lines.Add($Key + ' = ' + $Value)
        } else {
            $insertAt = $lines.Count
            for ($index = $headerIndex + 1; $index -lt $lines.Count; $index++) {
                if ($lines[$index] -match '^\s*\[[^\]]+\]') {
                    $insertAt = $index
                    break
                }
            }
            $lines.Insert($insertAt, $Key + ' = ' + $Value)
        }
    }

    $encoding = New-Object System.Text.UTF8Encoding($hasBom)
    [System.IO.File]::WriteAllText($ConfigPath, ($lines -join $newline), $encoding)
}

function Add-SpicetifyArrayItem {
    param(
        [Parameter(Mandatory = $true)][string]$ConfigPath,
        [Parameter(Mandatory = $true)][string]$CliPath,
        [Parameter(Mandatory = $true)][string]$Key,
        [Parameter(Mandatory = $true)][string]$Item
    )

    # First repair a legacy [Setting] entry. This also preserves every other
    # value while moving the array to the official [AdditionalOptions] section.
    $legacy = Get-IniSectionValue -ConfigPath $ConfigPath -Section 'Setting' -Key $Key
    if ($legacy -ne '') {
        Update-IniListKey -ConfigPath $ConfigPath -Key $Key -Item $Item
    }

    $current = Get-IniValue -ConfigPath $ConfigPath -Key $Key
    $present = @($current -split '\|' | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne '' })
    if ($present -contains $Item) {
        return
    }

    $result = Invoke-SpiceCli -CliPath $CliPath -Arguments @('config', $Key, $Item)
    $code = $result.ExitCode
    if ($result.Text) { Write-Host $result.Text }
    if ($code -ne 0) {
        throw "spicetify config $Key $Item failed with exit code $code."
    }

    $after = Get-IniValue -ConfigPath $ConfigPath -Key $Key
    $afterItems = @($after -split '\|' | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne '' })
    if ($afterItems -notcontains $Item) {
        # Older Spicetify versions do not write the array. Keep the install
        # usable, but never discard the other configured entries.
        Update-IniListKey -ConfigPath $ConfigPath -Key $Key -Item $Item
        $verified = Get-IniValue -ConfigPath $ConfigPath -Key $Key
        $verifiedItems = @($verified -split '\|' | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne '' })
        if ($verifiedItems -notcontains $Item) {
            throw "Spicetify did not register $Item in $Key."
        }
    }
}

function Remove-SpicetifyArrayItem {
    param(
        [Parameter(Mandatory = $true)][string]$ConfigPath,
        [string]$CliPath = '',
        [Parameter(Mandatory = $true)][string]$Key,
        [Parameter(Mandatory = $true)][string]$Item
    )

    if ($CliPath) {
        $result = Invoke-SpiceCli -CliPath $CliPath -Arguments @('config', $Key, ($Item + '-'))
        $code = $result.ExitCode
        if ($result.Text) { Write-Host $result.Text }
        if ($code -ne 0) {
            Write-Warning "spicetify config $Key $Item- failed with exit code $code; removing the entry directly."
        }
    }

    $current = Get-IniValue -ConfigPath $ConfigPath -Key $Key
    $items = @($current -split '\|' | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne '' })
    $baseName = [System.IO.Path]::GetFileNameWithoutExtension($Item)
    if ($items -contains $Item -or $items -contains $baseName) {
        Update-IniListKey -ConfigPath $ConfigPath -Key $Key -Item $Item -Remove
    }
}

function Set-SpicetifyConfigValue {
    param(
        [Parameter(Mandatory = $true)][string]$ConfigPath,
        [string]$CliPath = '',
        [Parameter(Mandatory = $true)][string]$Key,
        [Parameter(Mandatory = $true)][string]$Value
    )

    if ($CliPath) {
        $result = Invoke-SpiceCli -CliPath $CliPath -Arguments @('config', $Key, $Value)
        $code = $result.ExitCode
        if ($result.Text) { Write-Host $result.Text }
        if ($code -ne 0) {
            Write-Warning "spicetify config $Key $Value failed with exit code $code; updating the config directly."
        }
    }

    $current = Get-IniValue -ConfigPath $ConfigPath -Key $Key -Section 'Setting'
    if ($current -ne $Value) {
        Set-IniValue -ConfigPath $ConfigPath -Section 'Setting' -Key $Key -Value $Value
    }
}

function ConvertTo-SpiceVersion {
    param([string]$Text)
    if (-not $Text) { return $null }
    $match = [regex]::Match($Text, '(\d+\.\d+\.\d+(?:\.\d+)?)')
    if (-not $match.Success) { return $null }
    try {
        return [version]$match.Groups[1].Value
    } catch {
        return $null
    }
}

function Get-SpotifyVersion {
    param([string]$SpotifyPath)
    if (-not $SpotifyPath -or -not (Test-Path -LiteralPath $SpotifyPath -PathType Leaf)) {
        return $null
    }
    try {
        $info = [System.Diagnostics.FileVersionInfo]::GetVersionInfo($SpotifyPath)
        return ConvertTo-SpiceVersion -Text ($info.ProductVersion + ' ' + $info.FileVersion)
    } catch {
        return $null
    }
}

function Get-SpicetifyVersion {
    param([Parameter(Mandatory = $true)][string]$CliPath)
    foreach ($argument in @('--version', '-v')) {
        try {
            $result = Invoke-SpiceCli -CliPath $CliPath -Arguments @($argument)
            $text = $result.Text
            $version = ConvertTo-SpiceVersion -Text $text
            if ($version) { return $version }
        } catch {
            # Try the next spelling used by older Spicetify releases.
        }
    }
    return $null
}

function Assert-SpicetifyCompatibility {
    param(
        [Parameter(Mandatory = $true)][string]$CliPath,
        [string]$SpotifyPath = ''
    )

    $spicetifyVersion = Get-SpicetifyVersion -CliPath $CliPath
    if ($spicetifyVersion) {
        if ($spicetifyVersion -lt [version]'2.30.0') {
            throw "Spicetify $spicetifyVersion is too old. SpiceForge requires Spicetify 2.30.0 or newer."
        }
        Write-Host "Spicetify ver:  $spicetifyVersion"
    } else {
        Write-Warning 'Could not read the Spicetify version. Continuing; update Spicetify if the app does not appear.'
    }

    $spotifyVersion = Get-SpotifyVersion -SpotifyPath $SpotifyPath
    if ($spotifyVersion) {
        if ($spotifyVersion -lt [version]'1.2.0') {
            Write-Warning "Spotify $spotifyVersion is older than the tested 1.2.x line. SpiceForge may not patch correctly."
        } elseif ($spotifyVersion -ge [version]'1.3.0') {
            Write-Warning "Spotify $spotifyVersion is newer than the tested 1.2.x line. Check for a SpiceForge update if the UI looks wrong."
        }
        Write-Host "Spotify ver:    $spotifyVersion"
    } else {
        Write-Warning 'Could not read the Spotify version. Continuing; the dashboard reports its detected surface at runtime.'
    }
    return [pscustomobject]@{ Spicetify = $spicetifyVersion; Spotify = $spotifyVersion }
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
    if ($env:SPICEFORGE_SPOTIFY_RUNNING -eq '1') {
        return $true
    }
    if ($env:SPICEFORGE_SPOTIFY_RUNNING -eq '0') {
        return $false
    }
    return [bool](Get-Process -Name 'Spotify' -ErrorAction SilentlyContinue)
}

function Invoke-SpicetifyApply {
    param([Parameter(Mandatory = $true)][string]$CliPath)

    if (Test-SpotifyRunning) {
        Write-Warning 'Spotify is running. Spicetify cannot patch a running client.'
        return 2
    }

    $result = Invoke-SpiceCli -CliPath $CliPath -Arguments @('apply')
    $code = $result.ExitCode
    if ($result.Text) { Write-Host $result.Text }
    if ($code -ne 0) {
        throw "spicetify apply failed with exit code $code. Close Spotify completely (including the tray icon), then run 'spicetify apply' in a terminal."
    }
    return 0
}

function Get-SpiceFileSha256 {
    param([Parameter(Mandatory = $true)][string]$Path)
    $sha = [System.Security.Cryptography.SHA256]::Create()
    try {
        $stream = [System.IO.File]::OpenRead($Path)
        try {
            $bytes = $sha.ComputeHash($stream)
        } finally {
            $stream.Dispose()
        }
    } finally {
        $sha.Dispose()
    }
    return ([System.BitConverter]::ToString($bytes) -replace '-', '').ToLowerInvariant()
}

function Get-ThemeFileHashes {
    param([Parameter(Mandatory = $true)][string]$ThemePath)
    $result = [ordered]@{}
    if (-not (Test-Path -LiteralPath $ThemePath -PathType Container)) {
        return $result
    }
    # Resolve the root so a short (8.3) path from the environment cannot make
    # relative names start part-way through the theme folder name.
    $root = (Get-Item -LiteralPath $ThemePath).FullName.TrimEnd('\', '/')
    Get-ChildItem -LiteralPath $root -File -Recurse | ForEach-Object {
        $relative = $_.FullName.Substring($root.Length).TrimStart('\', '/')
        $result[$relative] = Get-SpiceFileSha256 -Path $_.FullName
    }
    return $result
}

function Test-ThemeFileHashes {
    param(
        [Parameter(Mandatory = $true)][string]$ThemePath,
        [Parameter(Mandatory = $true)]$Expected
    )
    if (-not (Test-Path -LiteralPath $ThemePath -PathType Container)) {
        return $false
    }
    $current = Get-ThemeFileHashes -ThemePath $ThemePath
    $expectedNames = @($Expected.PSObject.Properties.Name)
    if ($current.Count -ne $expectedNames.Count) {
        return $false
    }
    foreach ($name in $expectedNames) {
        if (-not $current.Contains($name)) {
            return $false
        }
        if ($current[$name] -ne [string]$Expected.$name) {
            return $false
        }
    }
    return $true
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
