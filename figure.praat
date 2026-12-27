# يرسم الصوت المحدد وملف TextGrid المحدد معه بعناوين عربية مرتبة
# حدّد Sound وTextGrid معًا في النافذة الرئيسية ثم شغّل البرنامج.
# ArabyBot, 2026. CC0: https://arabybot.com/guides/praat-arabic
procedure arabic: .text$
  .words$# = splitByWhitespace$# (.text$)
  .r$ = ""
  for .i to size (.words$#)
    .r$ = .words$# [.i] + " " + .r$
  endfor
endproc

sound = selected ("Sound")
grid = selected ("TextGrid")
selectObject: sound
spectrogram = To Spectrogram: 0.005, 5000, 0.002, 20, "Gaussian"

Erase all
Times
12
Select inner viewport: 0.8, 6.8, 0.5, 2.1
Paint: 0, 0, 0, 5000, 100, "yes", 45, 6, 0, "no"
Draw inner box
Marks left every: 1, 1000, "yes", "yes", "no"
@arabic: "التردد بالهرتز"
Text: 0, "Left", 5350, "Half", arabic.r$
selectObject: grid
Select inner viewport: 0.8, 6.8, 0.5, 2.9
Draw: 0, 0, "yes", "yes", "no"
Draw inner box
Marks bottom every: 1, 0.1, "yes", "yes", "no"
@arabic: "الزمن بالثانية"
Text bottom: "yes", arabic.r$
Select outer viewport: 0, 7.2, 0, 3.6
removeObject: spectrogram
selectObject: sound, grid
