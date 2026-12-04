; SpiceForge installer (Inno Setup 6).
;
; Compile with scripts/build-installer.ts, or directly:
;   ISCC /DMyAppVersion=1.0.2 /DPayloadDir=..\dist /DOutDir=..\release SpiceForge.iss

#ifndef MyAppVersion
  #define MyAppVersion "1.0.2"
#endif
#ifndef PayloadDir
  #define PayloadDir "..\dist"
#endif
#ifndef OutDir
  #define OutDir "..\release"
#endif
#ifndef RepoRoot
  #define RepoRoot ".."
#endif

#define MyAppName "SpiceForge"
#define MyAppPublisher "SpiceForge"
#define MyAppURL "https://github.com/jock1111/spiceforge"
#define MyAppSupportURL "https://github.com/jock1111/spiceforge/issues"
#define MyAppUpdatesURL "https://github.com/jock1111/spiceforge/releases"

[Setup]
AppId={{9C5F2B71-6D34-4E8A-9B7C-1F0D2E4A6B83}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} {#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
AppSupportURL={#MyAppSupportURL}
AppUpdatesURL={#MyAppUpdatesURL}
VersionInfoVersion={#MyAppVersion}
VersionInfoProductName={#MyAppName}
VersionInfoDescription={#MyAppName} installer
DefaultDirName={localappdata}\SpiceForge
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes
DisableDirPage=no
PrivilegesRequired=lowest
OutputDir={#OutDir}
OutputBaseFilename=SpiceForge-Setup
SetupIconFile={#RepoRoot}\assets\icon.ico
UninstallDisplayIcon={app}\SpiceForge.ico
UninstallDisplayName={#MyAppName} {#MyAppVersion}
WizardStyle=modern
WizardImageFile={#RepoRoot}\assets\wizard.bmp
WizardSmallImageFile={#RepoRoot}\assets\wizard-small.bmp
LicenseFile={#RepoRoot}\LICENSE
InfoBeforeFile=INFO.txt
Compression=lzma2/max
SolidCompression=yes
MinVersion=10.0
CloseApplications=no
AllowNoIcons=yes
UsePreviousAppDir=yes
ChangesAssociations=no
ChangesEnvironment=no

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Files]
; The payload mirrors a Spicetify data folder: CustomApps, Extensions, Themes.
Source: "{#PayloadDir}\*"; DestDir: "{app}\payload"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "scripts\*.ps1"; DestDir: "{app}\scripts"; Flags: ignoreversion
Source: "{#RepoRoot}\assets\icon.ico"; DestDir: "{app}"; DestName: "SpiceForge.ico"; Flags: ignoreversion
Source: "{#RepoRoot}\docs\INSTALL.md"; DestDir: "{app}"; DestName: "INSTALL.md"; Flags: ignoreversion
Source: "{#RepoRoot}\CHANGELOG.md"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{group}\SpiceForge help"; Filename: "{app}\payload\INSTALL.txt"
Name: "{group}\Uninstall {#MyAppName}"; Filename: "{uninstallexe}"

[UninstallDelete]
Type: filesandordirs; Name: "{app}\payload"
Type: filesandordirs; Name: "{app}\logs"
Type: filesandordirs; Name: "{app}\scripts"

[Code]
const
  SpicetifyGuideURL = 'https://spicetify.app/docs/getting-started';
  SpotifyDownloadURL = 'https://www.spotify.com/download/windows/';

var
  DetectedSpotify: String;
  DetectedCli: String;
  DetectedConfig: String;

function FindOnPath(const ExeName: String): String;
var
  PathEnv: String;
  Item: String;
  Separator: Integer;
begin
  Result := '';
  PathEnv := GetEnv('PATH');
  while PathEnv <> '' do
  begin
    Separator := Pos(';', PathEnv);
    if Separator = 0 then
    begin
      Item := PathEnv;
      PathEnv := '';
    end
    else
    begin
      Item := Copy(PathEnv, 1, Separator - 1);
      PathEnv := Copy(PathEnv, Separator + 1, Length(PathEnv));
    end;
    Item := RemoveQuotes(Trim(Item));
    if (Item <> '') and FileExists(AddBackslash(Item) + ExeName) then
    begin
      Result := AddBackslash(Item) + ExeName;
      Exit;
    end;
  end;
end;

function SpotifyPath(): String;
var
  Candidate: String;
  Location: String;
begin
  Result := '';

  Candidate := ExpandConstant('{userappdata}\Spotify\Spotify.exe');
  if FileExists(Candidate) then begin Result := Candidate; Exit; end;

  Candidate := ExpandConstant('{localappdata}\Spotify\Spotify.exe');
  if FileExists(Candidate) then begin Result := Candidate; Exit; end;

  Candidate := ExpandConstant('{localappdata}\Microsoft\WindowsApps\Spotify.exe');
  if FileExists(Candidate) then begin Result := Candidate; Exit; end;

  Candidate := ExpandConstant('{pf}\Spotify\Spotify.exe');
  if FileExists(Candidate) then begin Result := Candidate; Exit; end;

  if RegQueryStringValue(HKCU, 'Software\Microsoft\Windows\CurrentVersion\Uninstall\Spotify', 'InstallLocation', Location) then
  begin
    Location := RemoveQuotes(Trim(Location));
    if (Location <> '') and FileExists(AddBackslash(Location) + 'Spotify.exe') then
    begin
      Result := AddBackslash(Location) + 'Spotify.exe';
      Exit;
    end;
  end;

  if RegQueryStringValue(HKLM64, 'SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\Spotify', 'InstallLocation', Location) then
  begin
    Location := RemoveQuotes(Trim(Location));
    if (Location <> '') and FileExists(AddBackslash(Location) + 'Spotify.exe') then
    begin
      Result := AddBackslash(Location) + 'Spotify.exe';
      Exit;
    end;
  end;

  Result := FindOnPath('Spotify.exe');
end;

function SpicetifyPath(): String;
var
  Candidate: String;
begin
  Result := '';

  Candidate := ExpandConstant('{localappdata}\Spicetify\spicetify.exe');
  if FileExists(Candidate) then begin Result := Candidate; Exit; end;

  Candidate := ExpandConstant('{localappdata}\Programs\Spicetify\spicetify.exe');
  if FileExists(Candidate) then begin Result := Candidate; Exit; end;

  Candidate := ExpandConstant('{userappdata}\spicetify\spicetify.exe');
  if FileExists(Candidate) then begin Result := Candidate; Exit; end;

  Result := FindOnPath('spicetify.exe');
end;

function SpicetifyConfigPath(): String;
begin
  Result := ExpandConstant('{userappdata}\spicetify\config-xpui.ini');
  if not FileExists(Result) then
    Result := '';
end;

function RequirementsText(): String;
begin
  Result := 'SpiceForge needs two things before it can install. This page checks for them now.' + #13#10 + #13#10;

  if DetectedSpotify <> '' then
    Result := Result + '[OK]      Spotify: ' + DetectedSpotify
  else
    Result := Result + '[MISSING] Spotify was not found. Download it from ' + SpotifyDownloadURL;

  Result := Result + #13#10#13#10;

  if DetectedCli <> '' then
    Result := Result + '[OK]      Spicetify: ' + DetectedCli
  else
    Result := Result + '[MISSING] Spicetify CLI was not found. Install it from ' + SpicetifyGuideURL;

  Result := Result + #13#10#13#10;

  if DetectedConfig <> '' then
    Result := Result + '[OK]      Spicetify config: ' + DetectedConfig
  else
    Result := Result + '[MISSING] Spicetify has not been initialised yet. Run "spicetify backup apply" once.';

  Result := Result + #13#10#13#10 +
    'SpiceForge installs per-user (no administrator rights), copies its files into your own Spicetify folder, ' +
    'backs up config-xpui.ini, and runs "spicetify apply" when Spotify is closed.';
end;

function ReadLogTail(const FileName: String): String;
var
  Content: AnsiString;
  StartPos: Integer;
begin
  Result := '';
  if not FileExists(FileName) then Exit;
  if LoadStringFromFile(FileName, Content) then
  begin
    if Length(Content) > 1400 then
      StartPos := Length(Content) - 1400
    else
      StartPos := 1;
    Result := Copy(Content, StartPos, Length(Content));
  end;
end;

function InitializeSetup(): Boolean;
begin
  DetectedSpotify := SpotifyPath();
  DetectedCli := SpicetifyPath();
  DetectedConfig := SpicetifyConfigPath();
  Result := True;
end;

procedure InitializeWizard();
begin
  CreateOutputMsgPage(
    wpSelectDir,
    'Requirements',
    'Spotify and Spicetify must be installed',
    RequirementsText()
  );
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  ErrorCode: Integer;
begin
  Result := '';

  if DetectedSpotify = '' then
  begin
    if MsgBox('Spotify was not found in the usual locations.' + #13#10#13#10 +
      'Open the Spotify download page now?', mbConfirmation, MB_YESNO) = IDYES then
      ShellExec('open', SpotifyDownloadURL, '', '', SW_SHOWNORMAL, ewNoWait, ErrorCode);

    if MsgBox('Continue installing SpiceForge without Spotify?' + #13#10 +
      'You will need Spotify installed before the theme can be applied.', mbConfirmation, MB_YESNO) = IDNO then
      Result := 'Install Spotify first, then run this installer again.';
  end;

  if Result <> '' then Exit;

  if DetectedCli = '' then
  begin
    if MsgBox('The Spicetify CLI was not found.' + #13#10#13#10 +
      'Open the official installation guide now?', mbConfirmation, MB_YESNO) = IDYES then
      ShellExec('open', SpicetifyGuideURL, '', '', SW_SHOWNORMAL, ewNoWait, ErrorCode);

    if MsgBox('Continue installing SpiceForge without Spicetify?' + #13#10 +
      'SpiceForge cannot be activated until Spicetify is installed and patched.', mbConfirmation, MB_YESNO) = IDNO then
      Result := 'Install Spicetify, run "spicetify backup apply" once, then run this installer again.';
  end;

  if Result <> '' then Exit;

  if DetectedConfig = '' then
  begin
    MsgBox('Spicetify is installed but has not been initialised.' + #13#10#13#10 +
      'Run "spicetify backup apply" in a terminal once, then run this installer again.',
      mbError, MB_OK);
    Result := 'Spicetify is not initialised (config-xpui.ini is missing).';
  end;
end;

procedure CurStepChanged(CurStep: TSetupStep);
var
  ResultCode: Integer;
  Parameters: String;
begin
  if CurStep <> ssPostInstall then Exit;

  Parameters :=
    '-NoProfile -ExecutionPolicy Bypass -File "' + ExpandConstant('{app}\scripts\activate.ps1') + '"' +
    ' -PayloadDir "' + ExpandConstant('{app}\payload') + '"' +
    ' -LogDir "' + ExpandConstant('{app}\logs') + '"' +
    ' -AppVersion "{#MyAppVersion}"';

  if not Exec('powershell.exe', Parameters, '', SW_HIDE, ewWaitUntilTerminated, ResultCode) then
  begin
    if WizardSilent then
      Log('Could not start PowerShell for activation.')
    else
      MsgBox('SpiceForge was installed, but PowerShell could not be started, so activation did not run.' + #13#10 + #13#10 +
        'Open a terminal and run:' + #13#10 +
        'spicetify config custom_apps spiceforge && spicetify config extensions spiceforge.js && spicetify apply',
        mbError, MB_OK);
    Exit;
  end;

  if ResultCode = 2 then
  begin
    if WizardSilent then
      Log('SpiceForge installed; Spotify was running so spicetify apply was skipped.')
    else
      MsgBox('SpiceForge was installed, but Spotify is running, so the patch could not be applied.' + #13#10 + #13#10 +
        'Quit Spotify from the tray icon, then run:' + #13#10 + 'spicetify apply' + #13#10 + #13#10 +
        'Log: ' + ExpandConstant('{app}\logs\activate.log'), mbInformation, MB_OK);
  end
  else if ResultCode <> 0 then
  begin
    if WizardSilent then
      Log('SpiceForge activation failed and was rolled back. See ' + ExpandConstant('{app}\logs\activate.log'))
    else
      MsgBox('SpiceForge activation failed. The installer restored your previous Spicetify files and config.' + #13#10#13#10 +
        ReadLogTail(ExpandConstant('{app}\logs\activate.log')) + #13#10#13#10 +
        'Full log: ' + ExpandConstant('{app}\logs\activate.log') + #13#10 +
        'You can close Spotify completely and try again.',
        mbError, MB_OK);
  end
  else
  begin
    if WizardSilent then
      Log('SpiceForge installed and applied.')
    else
      MsgBox('SpiceForge is installed.' + #13#10#13#10 +
        'Start Spotify and click the paintbrush in the top bar, or open SpiceForge from the sidebar.',
        mbInformation, MB_OK);
  end;
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
var
  ResultCode: Integer;
  Parameters: String;
  FullRestore: Boolean;
begin
  if CurUninstallStep <> usUninstall then Exit;

  FullRestore := False;
  if not UninstallSilent then
    FullRestore := MsgBox('Also restore the Spicetify config snapshot from the first install?' + #13#10 + #13#10 +
      'No (recommended): remove only SpiceForge and keep the Spicetify settings you changed since installing.' + #13#10 +
      'Yes: restore the original config and discard those later changes.',
      mbConfirmation, MB_YESNO or MB_DEFBUTTON2) = IDYES;

  Parameters :=
    '-NoProfile -ExecutionPolicy Bypass -File "' + ExpandConstant('{app}\scripts\restore.ps1') + '"' +
    ' -LogDir "' + ExpandConstant('{app}\logs') + '"';
  if FullRestore then
    Parameters := Parameters + ' -Full';

  if not FileExists(ExpandConstant('{app}\scripts\restore.ps1')) then Exit;

  if not Exec('powershell.exe', Parameters, '', SW_HIDE, ewWaitUntilTerminated, ResultCode) then
  begin
    if not UninstallSilent then
      MsgBox('SpiceForge files were removed, but PowerShell could not be started, so the Spicetify config was not cleaned up.',
        mbError, MB_OK);
    Exit;
  end;

  if ResultCode = 2 then
  begin
    if not UninstallSilent then
      MsgBox('SpiceForge was removed, but Spotify is running, so the patch was not refreshed.' + #13#10 + #13#10 +
        'Quit Spotify and run: spicetify apply', mbInformation, MB_OK);
  end
  else if ResultCode <> 0 then
  begin
    if not UninstallSilent then
      MsgBox('SpiceForge was removed, but cleaning up the Spicetify config failed.' + #13#10#13#10 +
        'Log: ' + ExpandConstant('{app}\logs\restore.log'), mbError, MB_OK);
  end;
end;
