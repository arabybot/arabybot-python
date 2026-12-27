form: "x"
  sentence: "Out", "."
endform
Erase all
Times
14
Select outer viewport: 0, 7, 0, 5
Axes: 0, 1, 0, 1
Draw inner box
Text left: "yes", "الزمن بالثانية"
Text bottom: "yes", "الزمن بالثانية"
Text: 0.02, "Left", 0.93, "Half", "A"
Text: 0.6, "Centre", 0.93, "Half", "الزمن بالثانية"
Text: 0.02, "Left", 0.80, "Half", "B nbsp"
Text: 0.6, "Centre", 0.80, "Half", "الزمن بالثانية"
Text: 0.02, "Left", 0.67, "Half", "C (Hz)"
Text: 0.6, "Centre", 0.67, "Half", "التردد (Hz)"
Text: 0.02, "Left", 0.54, "Half", "D nbsp"
Text: 0.6, "Centre", 0.54, "Half", "التردد (Hz)"
Text: 0.02, "Left", 0.41, "Half", "E swapped"
Text: 0.6, "Centre", 0.41, "Half", "بالثانية الزمن"
Text: 0.02, "Left", 0.28, "Half", "F 4 words"
Text: 0.6, "Centre", 0.28, "Half", "هل وصلت الرسالة اليوم؟"
Text: 0.02, "Left", 0.15, "Half", "G nbsp"
Text: 0.6, "Centre", 0.15, "Half", "هل وصلت الرسالة اليوم؟"
Save as 300-dpi PNG file: out$ + "/labels.png"
Save as PDF file: out$ + "/labels.pdf"
Erase all
s = Create Sound from formula: "x", 1, 0, 2, 44100, "0.3 * sin (2*pi*120*x)"
g = To TextGrid: "جملة كلمة", ""
Set interval text: 1, 1, "هل وصلت الرسالة اليوم؟"
Insert boundary: 2, 0.5
Insert boundary: 2, 1
Insert boundary: 2, 1.5
Set interval text: 2, 1, "هل"
Set interval text: 2, 2, "وصلت"
Set interval text: 2, 3, "الرسالة"
Set interval text: 2, 4, "اليوم؟"
Select outer viewport: 0, 6, 0, 4
selectObject: s, g
Draw: 0, 0, "yes", "yes", "yes"
Save as 300-dpi PNG file: out$ + "/grid.png"
writeInfoLine: praatVersion$, " ok"
