// box.swift: a window with one text field for the Mac, the same trick as window.ps1
import AppKit
let dir = CommandLine.arguments[1], next = dir + "/next.txt", now = dir + "/now.txt"
let app = NSApplication.shared; app.setActivationPolicy(.regular)
let menu = NSMenu(), item = NSMenuItem(), edit = NSMenu(title: "Edit"); item.submenu = edit; menu.addItem(NSMenuItem()); menu.addItem(item)
edit.addItem(withTitle: "Copy", action: #selector(NSText.copy(_:)), keyEquivalent: "c"); edit.addItem(withTitle: "Paste", action: #selector(NSText.paste(_:)), keyEquivalent: "v"); app.mainMenu = menu
let window = NSWindow(contentRect: NSRect(x: 100, y: 100, width: 500, height: 300), styleMask: [.titled], backing: .buffered, defer: false), text = NSTextView(frame: NSRect(x: 0, y: 0, width: 500, height: 300)); text.isRichText = false
window.contentView = text; window.level = .floating; window.makeKeyAndOrderFront(nil); app.activate(ignoringOtherApps: true)
Timer.scheduledTimer(withTimeInterval: 0.05, repeats: true) { _ in
  if let new = try? String(contentsOfFile: next, encoding: .utf8) { try? FileManager.default.removeItem(atPath: next); text.string = new; app.activate(ignoringOtherApps: true); window.makeKeyAndOrderFront(nil); window.makeFirstResponder(text); text.selectAll(nil) }
  try? text.string.write(toFile: now, atomically: true, encoding: .utf8)
}
app.run()
