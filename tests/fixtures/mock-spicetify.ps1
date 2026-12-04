# Test double for the Spicetify CLI.
#
# The installer tests launch this as a real child process through
# SPICEFORGE_SPICETIFY_CLI. It edits the same config file with the same array
# semantics as the real CLI, logs every call, and can fail apply on demand.
# No Spotify or Spicetify installation is touched.
param(
    [Parameter(ValueFromRemainingArguments = $true)][string[]]$CliArgs
)

$ErrorActionPreference = 'Stop'
$global:LASTEXITCODE = 0
$configPath = Join-Path $env:APPDATA 'spicetify\config-xpui.ini'
$logPath = $env:SPICEFORGE_MOCK_LOG

if ($env:SPICEFORGE_MOCK_LARGE_STREAMS -eq '1') {
    $blob = ('x' * 262144)
    [Console]::Error.WriteLine($blob)
    [Console]::Out.WriteLine($blob)
    exit 0
}

if ($logPath) {
    Add-Content -LiteralPath $logPath -Value (($CliArgs -join ' ') + " pid=$PID") -Encoding UTF8
}

function Set-MockArrayValue {
    param([string]$Key, [string]$RawValue)
    $text = [System.IO.File]::ReadAllText($configPath)
    $newline = if ($text.Contains("`r`n")) { "`r`n" } else { "`n" }
    $lines = New-Object System.Collections.Generic.List[string]
    foreach ($line in ($text -split "`r?`n")) { $lines.Add($line) }

    $remove = $RawValue.EndsWith('-')
    $item = if ($remove) { $RawValue.Substring(0, $RawValue.Length - 1) } else { $RawValue }
    $baseName = [System.IO.Path]::GetFileNameWithoutExtension($item)
    $pattern = '^\s*' + [regex]::Escape($Key) + '\s*=\s*(?<value>.*)$'
    $section = ''
    $header = -1
    $changed = $false

    for ($index = 0; $index -lt $lines.Count; $index++) {
        if ($lines[$index] -match '^\s*\[(?<name>[^\]]+)\]') {
            $section = $Matches['name']
            if ($section -eq 'AdditionalOptions' -and $header -lt 0) { $header = $index }
            continue
        }
        if ($section -ne 'AdditionalOptions' -or $lines[$index] -notmatch $pattern) { continue }
        $items = @($Matches['value'].Trim() -split '\|' | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne '' })
        $items = @($items | Where-Object { $_ -ne $item -and $_ -ne $baseName })
        if (-not $remove) { $items = @($items + $item) }
        $lines[$index] = $Key + ' = ' + (@($items | Select-Object -Unique) -join '|')
        $changed = $true
        break
    }

    if (-not $changed -and -not $remove) {
        if ($header -lt 0) {
            if ($lines.Count -gt 0 -and $lines[$lines.Count - 1] -ne '') { $lines.Add('') }
            $lines.Add('[AdditionalOptions]')
            $lines.Add($Key + ' = ' + $item)
        } else {
            $insertAt = $lines.Count
            for ($index = $header + 1; $index -lt $lines.Count; $index++) {
                if ($lines[$index] -match '^\s*\[[^\]]+\]') { $insertAt = $index; break }
            }
            $lines.Insert($insertAt, $Key + ' = ' + $item)
        }
    }

    [System.IO.File]::WriteAllText($configPath, ($lines -join $newline), (New-Object System.Text.UTF8Encoding($false)))
}

function Set-MockScalarValue {
    param([string]$Key, [string]$Value)
    $text = [System.IO.File]::ReadAllText($configPath)
    $newline = if ($text.Contains("`r`n")) { "`r`n" } else { "`n" }
    $lines = New-Object System.Collections.Generic.List[string]
    foreach ($line in ($text -split "`r?`n")) { $lines.Add($line) }
    $pattern = '^\s*' + [regex]::Escape($Key) + '\s*='
    $section = ''
    $header = -1
    for ($index = 0; $index -lt $lines.Count; $index++) {
        if ($lines[$index] -match '^\s*\[(?<name>[^\]]+)\]') {
            $section = $Matches['name']
            if ($section -eq 'Setting' -and $header -lt 0) { $header = $index }
            continue
        }
        if ($section -eq 'Setting' -and $lines[$index] -match $pattern) {
            $lines[$index] = $Key + ' = ' + $Value
            [System.IO.File]::WriteAllText($configPath, ($lines -join $newline), (New-Object System.Text.UTF8Encoding($false)))
            return
        }
    }
    if ($header -lt 0) {
        $lines.Add('[Setting]')
        $header = $lines.Count - 1
    }
    $insertAt = $lines.Count
    for ($index = $header + 1; $index -lt $lines.Count; $index++) {
        if ($lines[$index] -match '^\s*\[[^\]]+\]') { $insertAt = $index; break }
    }
    $lines.Insert($insertAt, $Key + ' = ' + $Value)
    [System.IO.File]::WriteAllText($configPath, ($lines -join $newline), (New-Object System.Text.UTF8Encoding($false)))
}

try {
    if ($CliArgs.Count -eq 0) {
        exit 2
    }
    switch ($CliArgs[0]) {
        '--version' {
            $version = if ($env:SPICEFORGE_MOCK_VERSION) { $env:SPICEFORGE_MOCK_VERSION } else { '2.30.0' }
            Write-Output $version
        }
        '-v' {
            $version = if ($env:SPICEFORGE_MOCK_VERSION) { $env:SPICEFORGE_MOCK_VERSION } else { '2.30.0' }
            Write-Output $version
        }
        'config' {
            if ($env:SPICEFORGE_MOCK_CONFIG_NOOP -eq '1') { exit 0 }
            if ($CliArgs.Count -lt 3) { exit 2 }
            $key = $CliArgs[1]
            $value = $CliArgs[2]
            if ($key -eq 'custom_apps' -or $key -eq 'extensions') {
                Set-MockArrayValue -Key $key -RawValue $value
            } else {
                Set-MockScalarValue -Key $key -Value $value
            }
        }
        'apply' {
            if ($env:SPICEFORGE_MOCK_SPAWN_CHILD -eq '1') {
                # Spawn a real descendant without cmd.exe, which some managed
                # hosts block by policy. The tree-kill test only needs a child
                # that outlives a direct Kill().
                $info = New-Object System.Diagnostics.ProcessStartInfo
                $info.FileName = (Get-Process -Id $PID).Path
                $info.Arguments = '-NoProfile -NonInteractive -Command "Start-Sleep -Seconds 30"'
                $info.UseShellExecute = $false
                $info.CreateNoWindow = $true
                $child = [System.Diagnostics.Process]::Start($info)
                if ($env:SPICEFORGE_MOCK_CHILD_PID_FILE) {
                    Set-Content -LiteralPath $env:SPICEFORGE_MOCK_CHILD_PID_FILE -Value $child.Id -Encoding ASCII
                }
            }
            $sleepMs = 0
            if ($env:SPICEFORGE_MOCK_APPLY_SLEEP_MS) { $sleepMs = [int]$env:SPICEFORGE_MOCK_APPLY_SLEEP_MS }
            if ($sleepMs -gt 0) { Start-Sleep -Milliseconds $sleepMs }
            $failNow = $env:SPICEFORGE_MOCK_APPLY_FAIL -eq '1'
            $failOnce = $env:SPICEFORGE_MOCK_APPLY_FAIL_ONCE -eq '1'
            $failOnceMarker = Join-Path $env:TEMP 'spiceforge-mock-apply-failed-once'
            if ($failOnce -and -not (Test-Path -LiteralPath $failOnceMarker)) {
                New-Item -ItemType File -Path $failOnceMarker -Force | Out-Null
                $failNow = $true
            }
            if ($failNow) {
                [Console]::Error.WriteLine('mock spicetify: apply failed on purpose')
                exit 1
            }
            Write-Output 'mock spicetify: applied'
        }
        default {
            [Console]::Error.WriteLine("mock spicetify: unsupported command $($CliArgs -join ' ')")
            exit 2
        }
    }
} catch {
    [Console]::Error.WriteLine("mock spicetify: $($_.Exception.Message)")
    exit 1
}
exit 0
