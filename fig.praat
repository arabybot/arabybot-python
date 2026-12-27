# Praat يرسم كلمات العنوان العربي بترتيب معكوس، فنعكسها قبل الرسم
procedure arabic: .text$
  .words$# = splitByWhitespace$# (.text$)
  .r$ = ""
  for .i to size (.words$#)
    .r$ = .words$# [.i] + " " + .r$
  endfor
endproc
procedure panel: .name$, .t1, .t2, .y
  .s = Read from file: "/tmp/g/" + .name$ + ".wav"
  .g = Read from file: "/tmp/g/" + .name$ + ".TextGrid"
  selectObject: .s
  .sp = To Spectrogram: 0.005, 5000, 0.002, 20, "Gaussian"
  Select inner viewport: 0.8, 6.8, .y, .y + 1.5
  Paint: .t1, .t2, 0, 5000, 100, "yes", 45, 6, 0, "no"
  Draw inner box
  Marks left every: 1, 1000, "yes", "yes", "no"
  @arabic: "التردد بالهرتز"
  Text: .t1, "Left", 5350, "Half", arabic.r$
  selectObject: .g
  .p = Extract part: .t1, .t2, "yes"
  Select inner viewport: 0.8, 6.8, .y + 1.5, .y + 2.3
  Draw: .t1, .t2, "yes", "yes", "no"
  Draw inner box
  Marks bottom every: 1, 0.1, "yes", "yes", "no"
endproc
Erase all
Times
12
@panel: "كتب", 0.2, 0.7, 0.5
@panel: "كتّب", 0.2, 0.7, 3.6
@arabic: "الزمن بالثانية"
Text bottom: "yes", arabic.r$
Select outer viewport: 0, 7.2, 0, 6.6
Save as 300-dpi PNG file: "/tmp/g/shadda.png"
Save as PDF file: "/tmp/g/shadda.pdf"
Erase all
@panel: "كاتب", 0.2, 0.7, 0.5
@arabic: "الزمن بالثانية"
Text bottom: "yes", arabic.r$
Select outer viewport: 0, 7.2, 0, 3.5
Save as 300-dpi PNG file: "/tmp/g/alef.png"
Erase all
Select inner viewport: 0.8, 6, 0.6, 3.4
a = Read from file: "/tmp/s/خبر.wav"
pa = To Pitch: 0, 60, 160
b = Read from file: "/tmp/s/سؤال.wav"
pb = To Pitch: 0, 60, 160
Line width: 2
Blue
selectObject: pa
Draw: 0, 1.6, 60, 130, "no"
Red
selectObject: pb
Draw: 0, 1.6, 60, 130, "no"
Black
Line width: 1
Draw inner box
Marks left every: 1, 20, "yes", "yes", "yes"
Marks bottom every: 1, 0.2, "yes", "yes", "no"
@arabic: "درجة الصوت بالهرتز"
Text: 0, "Left", 134, "Half", arabic.r$
@arabic: "الزمن بالثانية"
Text bottom: "yes", arabic.r$
Select outer viewport: 0, 6.4, 0, 4.2
Save as 300-dpi PNG file: "/tmp/g/pitch.png"
writeInfoLine: "figures ok"
