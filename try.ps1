$ErrorActionPreference='Continue'
Add-Type -AssemblyName System.Windows.Forms,System.Drawing
Add-Type @'
using System; using System.Runtime.InteropServices;
public class U { [StructLayout(LayoutKind.Sequential)] public struct R { public int L,T,Rt,B; }
[DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out R r);
[DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr h,int x,int y,int w,int t,bool p);
[DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h); }
'@
New-Item -ItemType Directory -Force report,dist | Out-Null
$W='C:\Program Files\WinRAR'
$sum=@("WinRAR " + (Get-Item "$W\WinRAR.exe").VersionInfo.FileVersion)
function Shot($n,$h){ $b=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $x=0;$y=0;$w=$b.Width;$t=$b.Height
  if($h){ $r=New-Object U+R; [void][U]::GetWindowRect($h,[ref]$r); $x=$r.L+7;$y=$r.T;$w=$r.Rt-$r.L-14;$t=$r.B-$r.T-7 }
  $i=New-Object System.Drawing.Bitmap $w,$t; $g=[System.Drawing.Graphics]::FromImage($i); $g.CopyFromScreen($x,$y,0,0,$i.Size); $i.Save("$PWD\report\$n.png"); $g.Dispose(); $i.Dispose() }
function Keys($k){ [System.Windows.Forms.SendKeys]::SendWait($k); Start-Sleep -Milliseconds 450 }
(New-Object -ComObject Shell.Application).MinimizeAll(); Start-Sleep 1
foreach($t in Get-ChildItem themes -Directory){ $o="$PWD\dist\$($t.Name).theme.rar"; Push-Location $t.FullName; & "$W\Rar.exe" a -r -m5 -idq $o * ; Pop-Location; & "$W\Rar.exe" t -idq $o; $sum+="$($t.Name) test=$LASTEXITCODE bytes=$((Get-Item $o).Length)" }
New-Item -ItemType Directory -Force pack\Photos,pack\Invoices | Out-Null
'a'*4000 | Set-Content 'pack\Invoice 1042.txt'; 'b'*9000 | Set-Content 'pack\Notes.txt'; 'c'*2000 | Set-Content pack\Photos\list.txt; 'd'*7000 | Set-Content pack\Invoices\1041.txt; 'e'*5000 | Set-Content 'pack\Price list.csv'
Push-Location pack; & "$W\Rar.exe" a -r -rr3 -idq ..\Project.rar *; Pop-Location
$first=$true; $try=0..9
foreach($n in 'ArabyHost_Rack_48x48','ArabyBot_Bubbles_48x48','ArabyHost_Rack_24x24','ArabyBot_Bubbles_24x24','ArabyHost_Rack_32x32','ArabyBot_Bubbles_32x32','ArabyHost_Rack_64x64','ArabyBot_Bubbles_64x64','ArabyHost_Rack_96x96','ArabyBot_Bubbles_96x96','ArabyHost_Rack_128x128','ArabyBot_Bubbles_128x128'){
  $title=($n -replace '^[^_]+_','') -replace '_',' '
  $p=Start-Process "$W\WinRAR.exe" "`"$PWD\dist\$n.theme.rar`"" -PassThru; Start-Sleep -Milliseconds 2500; Keys '{ENTER}'; Start-Sleep -Milliseconds 800; Keys '{ENTER}'
  Get-Process WinRAR -ErrorAction SilentlyContinue | Stop-Process -Force
  $p=Start-Process "$W\WinRAR.exe" "`"$PWD\Project.rar`"" -PassThru; Start-Sleep 2; $p.Refresh(); $h=$p.MainWindowHandle
  [void][U]::MoveWindow($h,10,10,1000,520,$true); [void][U]::SetForegroundWindow($h); Start-Sleep -Milliseconds 500
  $ok=$false
  foreach($i in $try){
    [void][U]::SetForegroundWindow($h); Keys '%n'; Keys 't'; if($first){ Shot 'menu2'; $first=$false }
    for($d=0;$d -lt $i;$d++){ [System.Windows.Forms.SendKeys]::SendWait('{DOWN}'); Start-Sleep -Milliseconds 120 }; Keys '{ENTER}'; Start-Sleep -Milliseconds 700
    $v=(Get-ChildItem -Recurse HKCU:\Software\WinRAR\Interface -ErrorAction SilentlyContinue | Where-Object { $_.Name -match 'heme' } | ForEach-Object { $k=$_; $k.GetValueNames() | ForEach-Object { "$_=$($k.GetValue($_))" } }) -join ' ; '
    if($v -match [regex]::Escape($n)){ $sum+="$n active after $i down: $v"; $try=@($i)+(0..9|Where-Object{$_ -ne $i}); $ok=$true; break }
    if($n -eq 'ArabyHost_Rack_48x48'){ Shot "step$i"; $sum+="step $i : $v" }
    Get-Process msedge,chrome,firefox -ErrorAction SilentlyContinue | Stop-Process -Force; Keys '{ESC}'
  }
  if(-not $ok){ $sum+="$n NOT active" }
  Start-Sleep 1; Shot "$n-3-archive" $h
  if($n -match '48x48'){ Keys '%h'; Keys 'a'; Start-Sleep -Milliseconds 700; Shot "$n-6-about" ; Keys '{ESC}'; Keys '%i'; Start-Sleep -Milliseconds 700; Shot "$n-5-info"; Keys '{ESC}' 
    Get-Process WinRAR -ErrorAction SilentlyContinue | Stop-Process -Force; $q=Start-Process "$W\WinRAR.exe" "`"$PWD\pack`"" -PassThru; Start-Sleep 2; $q.Refresh(); [void][U]::MoveWindow($q.MainWindowHandle,10,10,1000,520,$true); [void][U]::SetForegroundWindow($q.MainWindowHandle); Start-Sleep -Milliseconds 500; Shot "$n-7-folder" $q.MainWindowHandle; }
  Get-Process WinRAR -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep -Milliseconds 400
  Remove-Item "$env:APPDATA\WinRAR\Themes\*" -Recurse -Force -ErrorAction SilentlyContinue; Remove-Item HKCU:\Software\WinRAR\Interface\Themes -Recurse -Force -ErrorAction SilentlyContinue
}
Get-ChildItem -Recurse HKCU:\Software\WinRAR\Interface -ErrorAction SilentlyContinue | Where-Object { $_.Name -match 'heme' } | ForEach-Object { $sum+="$($_.Name): $($_.GetValueNames() | ForEach-Object { $_ })" }
Copy-Item dist report\dist -Recurse; $sum | Set-Content report\sum.txt; $sum
