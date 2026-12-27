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
