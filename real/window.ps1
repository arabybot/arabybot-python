# A window with one text box. It takes a new text from next.txt, selects it, and keeps now.txt equal to what the box holds.
param($dir)
Add-Type -AssemblyName System.Windows.Forms
$u = New-Object Text.UTF8Encoding $false
$f = New-Object Windows.Forms.Form; $f.TopMost = $true; $f.Text = 'Box'; $b = New-Object Windows.Forms.TextBox; $b.Multiline = $true; $b.Dock = 'Fill'; $f.Controls.Add($b)
$t = New-Object Windows.Forms.Timer; $t.Interval = 50
$t.add_Tick({ $n = "$dir\next.txt"; if (Test-Path $n) { try { $x = [IO.File]::ReadAllText($n, $u); Remove-Item $n; $b.Text = $x; $f.Activate(); [void]$b.Focus(); $b.SelectAll() } catch {} }; [IO.File]::WriteAllText("$dir\now.txt", $b.Text, $u) })
$t.Start(); [void]$f.ShowDialog()
