form: "x"
  sentence: "Out", "/tmp"
endform
synth = Create SpeechSynthesizer: "Arabic", "Male1"
Speech output settings: 44100, 0.01, 1.0, 1.0, 140, "IPA"
writeInfoLine: praatVersion$
procedure say: .name$, .text$
  selectObject: synth
  To Sound: .text$, "yes"
  .s = selected ("Sound")
  .t = selected ("TextGrid")
  selectObject: .s
  Save as WAV file: out$ + "/" + .name$ + ".wav"
  .f = To Formant (burg): 0, 5, 5000, 0.025, 50
  selectObject: .s
  .p = To Pitch: 0, 75, 500
  selectObject: .t
  Save as text file: out$ + "/raw-" + .name$ + ".TextGrid"
  .c = Get number of intervals: 4
  appendInfo: .name$, " | "
  for .k to .c
    selectObject: .t
    .l$ = Get label of interval: 4, .k
    .b = Get start time of interval: 4, .k
    .e = Get end time of interval: 4, .k
    if .l$ <> ""
      selectObject: .f
      .f1 = Get value at time: 1, (.b+.e)/2, "hertz", "linear"
      .f2 = Get value at time: 2, (.b+.e)/2, "hertz", "linear"
      appendInfo: .l$, " ", fixed$ (.b, 3), "-", fixed$ (.e, 3), " ", fixed$ ((.e-.b)*1000, 0), "ms F1 ", fixed$ (.f1, 0), " F2 ", fixed$ (.f2, 0), " ; "
    endif
  endfor
  selectObject: .p
  .max = Get maximum: 0, 0, "Hertz", "parabolic"
  .min = Get minimum: 0, 0, "Hertz", "parabolic"
  selectObject: .s
  .dur = Get total duration
  selectObject: .p
  .last = Get mean: .dur - 0.35, .dur, "Hertz"
  appendInfoLine: "| f0 min ", fixed$ (.min, 0), " max ", fixed$ (.max, 0), " end ", fixed$ (.last, 0), " dur ", fixed$ (.dur, 3)
endproc
@say: "كتب", "كَتَبَ"
@say: "كاتب", "كاتَبَ"
@say: "درس", "دَرَسَ"
@say: "درّس", "دَرَّسَ"
@say: "تين", "تِين"
@say: "طين", "طِين"
@say: "تاب", "تابَ"
@say: "طاب", "طابَ"
@say: "سام", "سامَ"
@say: "صام", "صامَ"
@say: "نور", "نُور"
@say: "سؤال", "هل وصلت الرسالة؟"
@say: "خبر", "وصلت الرسالة."
