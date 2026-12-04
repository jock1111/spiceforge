# SpiceForge environment detection.
# Prints a human-readable summary, or JSON with -Json for support tickets and
# automation. Reads only; never changes Spotify or Spicetify.

[CmdletBinding()]
param([switch]$Json)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'common.ps1')

$spotify = Find-SpotifyExe
$cli = Find-SpicetifyCli
$config = Get-SpicetifyConfigPath
$spotifyVersion = Get-SpotifyVersion -SpotifyPath $spotify
$spicetifyVersion = if ($cli) { Get-SpicetifyVersion -CliPath $cli } else { $null }
$customApps = ''
$extensions = ''
$appInstalled = $false
$extensionInstalled = $false

if ($config) {
    $customApps = Get-IniValue -ConfigPath $config -Key 'custom_apps'
    $extensions = Get-IniValue -ConfigPath $config -Key 'extensions'
    $appInstalled = @($customApps -split '\|' | Where-Object { $_.Trim() -eq 'spiceforge' }).Count -gt 0
    $extensionInstalled = @($extensions -split '\|' | Where-Object { $_.Trim() -eq 'spiceforge.js' }).Count -gt 0
}

$result = [pscustomobject]@{
    generatedAt        = (Get-Date).ToString('o')
    spotify            = $spotify
    spotifyVersion     = if ($spotifyVersion) { $spotifyVersion.ToString() } else { $null }
    spicetify          = $cli
    spicetifyVersion   = if ($spicetifyVersion) { $spicetifyVersion.ToString() } else { $null }
    config             = $config
    customApps         = $customApps
    extensions         = $extensions
    spiceforgeApp      = $appInstalled
    spiceforgeExtension = $extensionInstalled
    spotifyRunning     = (Test-SpotifyRunning)
    windowsVersion     = [System.Environment]::OSVersion.VersionString
    powershellVersion  = $PSVersionTable.PSVersion.ToString()
}

if ($Json) {
    $result | ConvertTo-Json -Depth 3
    exit 0
}

Write-Host 'SpiceForge environment'
Write-Host '----------------------'
if ($spotify) {
    $versionText = if ($spotifyVersion) { " ($spotifyVersion)" } else { '' }
    Write-Host "[OK]      Spotify:   $spotify$versionText"
} else {
    Write-Host '[MISSING] Spotify:   not found in the usual locations'
}
if ($cli) {
    $versionText = if ($spicetifyVersion) { " ($spicetifyVersion)" } else { '' }
    Write-Host "[OK]      Spicetify: $cli$versionText"
} else {
    Write-Host '[MISSING] Spicetify: CLI not found'
}
if ($config) {
    Write-Host "[OK]      Config:    $config"
} else {
    Write-Host '[MISSING] Config:    config-xpui.ini not found (run "spicetify backup apply" once)'
}
Write-Host ("[{0}] SpiceForge app installed" -f $(if ($appInstalled) { 'OK' } else { '--' }))
Write-Host ("[{0}] SpiceForge extension installed" -f $(if ($extensionInstalled) { 'OK' } else { '--' }))
Write-Host ("[{0}] Spotify is running" -f $(if ($result.spotifyRunning) { '!!' } else { 'OK' }))
Write-Host ''
Write-Host ("custom_apps = {0}" -f $customApps)
Write-Host ("extensions  = {0}" -f $extensions)
