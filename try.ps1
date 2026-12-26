$ErrorActionPreference='Continue'
Add-Type -AssemblyName System.Windows.Forms,System.Drawing
New-Item -ItemType Directory -Force report,dist | Out-Null
$W='C:\Program Files\WinRAR'
$sum=@("WinRAR " + (Get-Item "$W\WinRAR.exe").VersionInfo.FileVersion)
function Shot($n){ $b=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $i=New-Object System.Drawing.Bitmap $b.Width,$b.Height; $g=[System.Drawing.Graphics]::FromImage($i); $g.CopyFromScreen(0,0,0,0,$i.Size); $i.Save("$PWD\report\$n.png"); $g.Dispose(); $i.Dispose() }
function Keys($k){ [System.Windows.Forms.SendKeys]::SendWait($k); Start-Sleep -Milliseconds 1500 }
foreach($t in Get-ChildItem themes -Directory){ $o="$PWD\dist\$($t.Name).theme.rar"; Push-Location $t.FullName; & "$W\Rar.exe" a -r -m5 -idq $o * ; Pop-Location; & "$W\Rar.exe" t -idq $o; $sum+="$($t.Name) test=$LASTEXITCODE files=$((& "$W\Rar.exe" lb $o | Measure-Object).Count) bytes=$((Get-Item $o).Length)" }
New-Item -ItemType Directory -Force sample\photos | Out-Null
'a'*4000 | Set-Content sample\invoice-2026.txt; 'b'*9000 | Set-Content 'sample\notes.txt'; 'c'*2000 | Set-Content sample\photos\list.txt; 'd'*7000 | Set-Content 'sample\ملاحظات.txt'
& "$W\Rar.exe" a -r -idq "$PWD\sample.rar" sample
foreach($n in 'ArabyHost_Rack_48x48','ArabyBot_Bubbles_48x48','ArabyHost_Rack_32x32','ArabyBot_Bubbles_32x32'){
  $p=Start-Process "$W\WinRAR.exe" "`"$PWD\dist\$n.theme.rar`"" -PassThru; Start-Sleep 4; Shot "$n-1-asked"; Keys '{ENTER}'; Start-Sleep 2; Shot "$n-2-after"
  Get-Process WinRAR -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 1
  $k=Get-ItemProperty 'HKCU:\Software\WinRAR\Interface\Themes' -ErrorAction SilentlyContinue; $sum+="$n active: $($k.ActivePath)"
  $p=Start-Process "$W\WinRAR.exe" "`"$PWD\sample.rar`"" -PassThru; Start-Sleep 4; Shot "$n-3-archive"
  if($n -match '48x48'){ Keys '%w'; Start-Sleep 1; Shot "$n-4-wizard"; Keys '{ESC}'; Keys '%i'; Start-Sleep 1; Shot "$n-5-info"; Keys '{ESC}'; Keys '%h'; Keys 'a'; Start-Sleep 1; Shot "$n-6-about"; Keys '{ESC}' }
  Get-Process WinRAR -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 1
}
$sum+=(Get-ChildItem "$env:APPDATA\WinRAR\Themes" -ErrorAction SilentlyContinue | ForEach-Object { "installed: $($_.Name) $((Get-ChildItem $_.FullName -Recurse -File).Count) files" })
Copy-Item dist report\dist -Recurse; $sum | Set-Content report\sum.txt; $sum
