form: "x"
  sentence: "Out", "/tmp"
endform
writeInfoLine: praatVersion$
languages$# = splitByWhitespace$# ("Arabic")
synth = Create SpeechSynthesizer: "Arabic", "Male1"
Speech output settings: 44100, 0.01, 1.0, 1.0, 140, "IPA"
procedure say: .name$, .text$
  selectObject: synth
  To Sound: .text$, "yes"
  .n = numberOfSelected ()
  .s = selected ("Sound")
  .t = selected ("TextGrid")
  selectObject: .s
  .dur = Get total duration
  To Pitch: 0, 75, 300
  .p = selected ("Pitch")
  .f0 = Get mean: 0, 0, "Hertz"
  selectObject: .t
  .tiers = Get number of tiers
  appendInfoLine: .name$, " | ", .text$, " | dur ", fixed$ (.dur, 3), " | f0 ", fixed$ (.f0, 1), " | tiers ", .tiers
  for .i to .tiers
    .tn$ = Get tier name: .i
    .c = Get number of intervals: .i
    appendInfo: "   ", .tn$, ": "
    for .k to .c
      .l$ = Get label of interval: .i, .k
      .b = Get start time of interval: .i, .k
      .e = Get end time of interval: .i, .k
      if .l$ <> ""
        appendInfo: .l$, "=", fixed$ ((.e - .b) * 1000, 0), " "
      endif
    endfor
    appendInfoLine: ""
  endfor
  selectObject: .s
  Save as WAV file: out$ + "/" + .name$ + ".wav"
  selectObject: .t
  Save as text file: out$ + "/" + .name$ + ".TextGrid"
endproc
@say: "kataba", "كَتَبَ"
@say: "kaataba", "كاتَبَ"
@say: "sentence", "السلام عليكم"
@say: "question", "هل وصلت الرسالة؟"
@say: "statement", "وصلت الرسالة."
@say: "ma", "ماء"
@say: "sadd", "سَدّ"
@say: "sad", "سَد"
@say: "darasa", "دَرَسَ"
@say: "darrasa", "دَرَّسَ"
@say: "teen", "تين"
@say: "toot", "توت"
@say: "taab", "تاب"
procedure formants: .w$
  selectObject: "Sound " + .w$
  .f = To Formant (burg): 0, 5, 5500, 0.025, 50
  selectObject: "TextGrid " + .w$
endproc
# a figure drawn by Praat itself, with an Arabic TextGrid made by hand
Read from file: out$ + "/kaataba.wav"
s = selected ("Sound")
Rename: "kaataba"
dur = Get total duration
g = To TextGrid: "كلمة مقطع", ""
Set interval text: 1, 1, "كاتَبَ"
Insert boundary: 2, dur * 0.45
Insert boundary: 2, dur * 0.72
Set interval text: 2, 1, "كا"
Set interval text: 2, 2, "تَ"
Set interval text: 2, 3, "بَ"
Save as text file: out$ + "/arabic.TextGrid"
Erase all
Select outer viewport: 0, 6, 0, 4
selectObject: s, g
Draw: 0, 0, "yes", "yes", "yes"
Save as 300-dpi PNG file: out$ + "/figure.png"
