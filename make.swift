import Foundation
// what an app does when it saves a file: the name goes through Foundation
let dir = CommandLine.arguments[1]
for n in ["أسعار.pdf", "إعلان.jpg", "آراء.txt", "مؤسسة.png", "رئيسي.html", "فاتورة.pdf", "مرحبا.txt"] {
  let u = URL(fileURLWithPath: dir).appendingPathComponent(n)
  try! "x".write(to: u, atomically: true, encoding: .utf8)
}
