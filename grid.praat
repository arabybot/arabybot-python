s = Read from file: "/tmp/g/كاتب.wav"
r = Read from file: "/tmp/g/raw-كاتب.TextGrid"
n = Get number of intervals: 4
k = 0
for i to n
  l$ = Get label of interval: 4, i
  if l$ <> ""
    k += 1
    b [k] = Get start time of interval: 4, i
    fin = Get end time of interval: 4, i
  endif
endfor
selectObject: s
g = To TextGrid: "كلمة مقطع صوت", ""
writeInfoLine: k
Insert boundary: 1, b [1]
Insert boundary: 1, fin
Set interval text: 1, 2, "كاتَبَ"
Insert boundary: 2, b [1]
Insert boundary: 2, b [3]
Insert boundary: 2, b [5]
Insert boundary: 2, fin
Set interval text: 2, 2, "كا"
Set interval text: 2, 3, "تَ"
Set interval text: 2, 4, "بَ"
for i to k
  Insert boundary: 3, b [i]
endfor
Insert boundary: 3, fin
t$# = { "ك", "ا", "ت", "فتحة", "ب", "فتحة" }
for i to k
  Set interval text: 3, i + 1, t$# [i]
endfor
Save as text file: "/tmp/g/كاتب.TextGrid"
appendInfoLine: "saved"
Erase all
Times
12
Select outer viewport: 0, 6.5, 0, 3
selectObject: s
sp = To Spectrogram: 0.005, 5000, 0.002, 20, "Gaussian"
Paint: 0, 0, 0, 5000, 100, "yes", 50, 6, 0, "no"
Draw inner box
Marks left: 6, "yes", "yes", "no"
Text left: "yes", "التردد (Hz)"
Select outer viewport: 0, 6.5, 2.1, 5
selectObject: s, g
Draw: 0, 0, "yes", "yes", "no"
Draw inner box
Text bottom: "yes", "الزمن (ثانية)"
One mark bottom: 0, "yes", "yes", "no", ""
One mark bottom: 0.699, "yes", "yes", "no", ""
Select outer viewport: 0, 6.5, 0, 5
Save as 300-dpi PNG file: "/tmp/g/figure.png"
Save as PDF file: "/tmp/g/figure.pdf"
Erase all
a = Read from file: "/tmp/g/خبر.wav"
pa = To Pitch: 0, 75, 300
b = Read from file: "/tmp/g/سؤال.wav"
pb = To Pitch: 0, 75, 300
Select outer viewport: 0, 6, 0, 3.5
Blue
selectObject: pa
Draw: 0, 1.6, 60, 160, "no"
Red
selectObject: pb
Draw: 0, 1.6, 60, 160, "no"
Black
Draw inner box
Marks left every: 1, 20, "yes", "yes", "yes"
Marks bottom every: 1, 0.2, "yes", "yes", "no"
Text left: "yes", "درجة الصوت (Hz)"
Text bottom: "yes", "الزمن (ثانية)"
Save as 300-dpi PNG file: "/tmp/g/pitch.png"
appendInfoLine: "figures"
