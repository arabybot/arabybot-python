param([string]$Out = 'results')
$ErrorActionPreference = 'Continue'
New-Item -ItemType Directory $Out, dist -Force | Out-Null
$Out = (Resolve-Path $Out).Path
$csc = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'
curl.exe -sL -o keepass.zip https://downloads.sourceforge.net/keepass/KeePass-2.62.zip
Expand-Archive keepass.zip keepass -Force
& $csc /nologo /codepage:65001 /target:library /out:Probe.dll /r:keepass\KeePass.exe test\Probe.cs | Out-File "$Out\build.txt" -Encoding utf8
& $csc /nologo /codepage:65001 /out:keepass\MakeDatabase.exe /r:keepass\KeePass.exe test\MakeDatabase.cs | Out-File "$Out\build.txt" -Append -Encoding utf8
keepass\MakeDatabase.exe demo.kdbx demo test\entries.tsv
New-Item -ItemType Directory keepass\Languages, keepass\Plugins -Force | Out-Null
Copy-Item test\Arabic.lngx keepass\Languages; Copy-Item Probe.dll keepass\Plugins
$env:PROBE_OUT = "$Out\arabic"; New-Item -ItemType Directory $env:PROBE_OUT -Force | Out-Null
"<?xml version=`"1.0`" encoding=`"utf-8`"?><Configuration><Meta><PreferUserConfiguration>false</PreferUserConfiguration></Meta><Application><LanguageFile>Arabic.lngx</LanguageFile><Start><CheckForUpdate>false</CheckForUpdate><CheckForUpdateConfigured>true</CheckForUpdateConfigured></Start></Application></Configuration>" | Set-Content keepass\KeePass.config.xml -Encoding UTF8
$p = Start-Process keepass\KeePass.exe -ArgumentList "`"$pwd\demo.kdbx`"", '-pw:demo' -PassThru
if (-not $p.WaitForExit(120000)) { $p.Kill(); 'BAD KeePass did not finish' | Out-File "$env:PROBE_OUT\probe.txt" -Append -Encoding utf8 }
exit 0
