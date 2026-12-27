form: "x"
  sentence: "Out", "/tmp"
endform
synth = Create SpeechSynthesizer: "Arabic", "Male1"
Speech output settings: 44100, 0.01, 1.0, 1.0, 140, "IPA"
procedure say: .name$, .text$
  selectObject: synth
  To Sound: .text$, "yes"
  .s = selected ("Sound")
  .t = selected ("TextGrid")
  selectObject: .s
  Save as WAV file: out$ + "/" + .name$ + ".wav"
  selectObject: .t
  Save as text file: out$ + "/raw-" + .name$ + ".TextGrid"
endproc
@say: "كتب", "كَتَبَ"
@say: "كاتب", "كاتَبَ"
@say: "درس", "دَرَسَ"
@say: "درّس", "دَرَّسَ"
@say: "سيف", "سَيْف"
@say: "صيف", "صَيْف"
@say: "سؤال", "هل وصلت الرسالة؟"
@say: "خبر", "وصلت الرسالة."
appendInfoLine: "made"
