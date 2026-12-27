// The copied text of the computer, and the two presses that take a selected text and put another in its place.
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';

const pack = text => Buffer.from(text, 'utf8').toString('base64');
const unpack = text => Buffer.from(text, 'base64').toString('utf8');

/** Said to the person: "mac" the Mac has not allowed the presses yet, "nothing" no text there. */
export class Refused extends Error {
  constructor(why, detail = '') { super(`${why} ${detail}`.trim()); this.why = why; }
}

// One PowerShell stays open as long as the plugin runs, because starting it takes about half a second. It reads one request a line.
const POWERSHELL = String.raw`
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
$keys = $null
function Again($what) { for ($i = 0; ; $i++) { try { return (& $what) } catch { if ($i -ge 9) { throw }; Start-Sleep -Milliseconds 40 } } }
function Text { $t = Again { [System.Windows.Forms.Clipboard]::GetText() }; [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($t)) }
function Put($b) { $t = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($b)); [System.Windows.Forms.Clipboard]::SetDataObject($t, $true, 10, 50) }
function Press($k) {
  if (-not $script:keys) { $script:keys = Add-Type -Namespace Deck -Name Keys -PassThru -MemberDefinition '[DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, UIntPtr e); [DllImport("user32.dll")] public static extern uint GetClipboardSequenceNumber();' }
  $n = $script:keys::GetClipboardSequenceNumber()
  $script:keys::keybd_event(0x11, 0, 0, [UIntPtr]::Zero); $script:keys::keybd_event($k, 0, 0, [UIntPtr]::Zero); $script:keys::keybd_event($k, 0, 2, [UIntPtr]::Zero); $script:keys::keybd_event(0x11, 0, 2, [UIntPtr]::Zero)
  $n
}
[Console]::Out.WriteLine('ready')
while ($null -ne ($line = [Console]::In.ReadLine())) {
  $ask = $line.Split(' ')
  try {
    switch ($ask[0]) {
      'get' { $said = 'ok ' + (Text) }
      'set' { Put $ask[1]; $said = 'ok ' }
      'copy' {
        $n = Press 0x43; $said = 'none '
        for ($i = 0; $i -lt 40; $i++) { Start-Sleep -Milliseconds 20; if ($keys::GetClipboardSequenceNumber() -ne $n) { Start-Sleep -Milliseconds 40; $said = 'ok ' + (Text); break } }
      }
      'paste' { Put $ask[1]; Start-Sleep -Milliseconds 30; [void](Press 0x56); $said = 'ok ' }
      default { $said = 'none ' }
    }
  } catch { $said = 'wrong ' + [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes([string]$_)) }
  [Console]::Out.WriteLine($said)
}`;

class Windows {
  #shell = null;
  #queue = [];
  #idle;
  #open() {
    if (this.#shell) return this.#shell;
    const shell = spawn('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-STA', '-Command', POWERSHELL], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
    let first = true;
    createInterface({ input: shell.stdout }).on('line', line => { if (first) { first = false; return; } this.#queue.shift()?.go(line.trim()); });
    const over = wrong => { if (this.#shell !== shell) return; this.#shell = null; for (const one of this.#queue.splice(0)) one.stop(new Error(`PowerShell stopped. ${wrong?.message ?? ''}`)); };
    shell.on('error', over);
    shell.on('exit', () => over());
    shell.stdin.on('error', () => {});
    return (this.#shell = shell);
  }

  #ask(line) {
    return new Promise((go, stop) => {
      const timer = setTimeout(() => { this.#shell?.kill(); }, 15000);
      const end = then => value => { clearTimeout(timer); then(value); };
      this.#open();
      clearTimeout(this.#idle);
      // Nobody pressed a key for ten minutes: the PowerShell closes, and the next press opens it again.
      this.#idle = setTimeout(() => this.#shell?.stdin.end(), 600000);
      this.#idle.unref();
      this.#queue.push({ go: end(go), stop: end(stop) });
      this.#shell.stdin.write(`${line}\n`);
    }).then(answer => {
      const [state, text = ''] = answer.split(' ');
      if (state === 'none') throw new Refused('nothing');
      if (state !== 'ok') throw new Error(unpack(text));
      return unpack(text);
    });
  }

  warm() { this.#open(); }
  get() { return this.#ask('get'); }
  set(text) { return this.#ask(`set ${pack(text)}`); }
  copy() { return this.#ask('copy'); }
  paste(text) { return this.#ask(`paste ${pack(text)}`); }
}

function run(program, given, input) {
  return new Promise((go, stop) => {
    const child = spawn(program, given, { env: { ...process.env, LANG: 'en_US.UTF-8', LC_ALL: 'en_US.UTF-8' } });
    const out = [], wrong = [];
    const timer = setTimeout(() => child.kill(), 15000);
    child.stdout.on('data', part => out.push(part));
    child.stderr.on('data', part => wrong.push(part));
    child.on('error', stop);
    child.on('close', code => {
      clearTimeout(timer);
      if (code === 0) go(Buffer.concat(out).toString('utf8'));
      else stop(new Error(Buffer.concat(wrong).toString('utf8').slice(0, 400) || `${program} stopped`));
    });
    child.stdin.on('error', () => {});
    child.stdin.end(input ?? '');
  });
}

// "System Events" does the presses on a Mac, and macOS asks the person once whether it may. Key 8 is C and 9 is V in every keyboard language.
const MAC = `ObjC.import('AppKit');
function run(given) {
  const board = $.NSPasteboard.generalPasteboard, before = board.changeCount;
  Application('System Events').keyCode(Number(given[0]), { using: 'command down' });
  for (let i = 0; given[0] === '8' && i < 40; i++) { delay(0.02); if (board.changeCount !== before) { delay(0.04); return 'ok'; } }
  return given[0] === '8' ? 'none' : 'ok';
}`;

class Mac {
  warm() {}
  get() { return run('bash', [process.env.FAKE, 'pbpaste', '-Prefer', 'txt']); }
  set(text) { return run('bash', [process.env.FAKE, 'pbcopy', ], text); }
  async #press(key) {
    try {
      return (await run('bash', [process.env.FAKE, 'osascript', '-l', 'JavaScript', '-e', MAC, key])).trim();
    } catch (wrong) {
      if (/1002|1743|1719|-25211|not allowed|not authori[sz]ed|assistive/i.test(wrong.message)) throw new Refused('mac', wrong.message);
      throw wrong;
    }
  }

  async copy() {
    if (await this.#press('8') === 'none') throw new Refused('nothing');
    return this.get();
  }

  async paste(text) { await this.set(text); await this.#press('9'); }
}

export const clipboard = new Mac();
