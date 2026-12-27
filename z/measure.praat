# يقيس كل صوت كتبته في ملفات TextGrid: المدة ودرجة الصوت وأول مكوّنين (F1 وF2)
# ضع كل ملف wav بجوار ملف TextGrid بالاسم نفسه، ثم شغّل البرنامج واختر المجلد.
# النتيجة: ملف measures.csv في المجلد نفسه.
# ArabyBot, 2026. CC0: https://arabybot.com/guides/praat-arabic
form: "قياس الأصوات المعلَّمة"
  folder: "Folder", ""
  natural: "Tier number", "2"
  positive: "Formant ceiling (Hz)", "5000"
endform
table = Create Table with column names: "measures", 0, { "file", "label", "start_s", "duration_ms", "f0_hz", "f1_hz", "f2_hz" }
files$# = fileNames$# (folder$ + "/*.TextGrid")
for i to size (files$#)
  name$ = files$# [i] - ".TextGrid"
  if fileReadable (folder$ + "/" + name$ + ".wav")
    grid = Read from file: folder$ + "/" + files$# [i]
    sound = Read from file: folder$ + "/" + name$ + ".wav"
    pitch = To Pitch: 0, 75, 500
    selectObject: sound
    formant = To Formant (burg): 0, 5, formant_ceiling, 0.025, 50
    selectObject: grid
    n = Get number of intervals: tier_number
    for k to n
      selectObject: grid
      label$ = Get label of interval: tier_number, k
      if label$ <> ""
        t1 = Get start time of interval: tier_number, k
        t2 = Get end time of interval: tier_number, k
        selectObject: pitch
        f0 = Get mean: t1, t2, "Hertz"
        selectObject: formant
        f1 = Get value at time: 1, (t1 + t2) / 2, "hertz", "linear"
        f2 = Get value at time: 2, (t1 + t2) / 2, "hertz", "linear"
        selectObject: table
        Append row
        row = Get number of rows
        Set string value: row, "file", name$
        Set string value: row, "label", label$
        Set string value: row, "start_s", fixed$ (t1, 3)
        Set string value: row, "duration_ms", fixed$ ((t2 - t1) * 1000, 0)
        Set string value: row, "f0_hz", fixed$ (f0, 0)
        Set string value: row, "f1_hz", fixed$ (f1, 0)
        Set string value: row, "f2_hz", fixed$ (f2, 0)
      endif
    endfor
    removeObject: grid, sound, pitch, formant
  endif
endfor
selectObject: table
Save as comma-separated file: folder$ + "/measures.csv"
writeInfoLine: "انتهى القياس: ", size (files$#)
