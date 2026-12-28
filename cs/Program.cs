using System; using System.IO; using System.Linq;
int bad = 0; var src = File.ReadAllText("/w/fz.txt").TrimEnd('\n').Split('\n');
for (int d = 0; d < 3; d++) { var want = File.ReadAllText($"/w/want{d}.txt").TrimEnd('\n').Split('\n'); int b = 0; for (int i = 0; i < src.Length; i++) if (ArabicLine.Shape(src[i], d) != want[i]) { if (b++ < 3) Console.WriteLine(src[i] + " | " + ArabicLine.Shape(src[i], d) + " | " + want[i]); } Console.WriteLine($"C# dir {d}: lines {src.Length} different {b}"); bad += b; }
