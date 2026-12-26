# Vowel signs, Quran marks and tatweel.
ismark(sign::Char) =
    '\u0610' <= sign <= '\u061A' || sign == '\u0640' || '\u064B' <= sign <= '\u065F' || sign == '\u0670' ||
    '\u06D6' <= sign <= '\u06DC' || '\u06DF' <= sign <= '\u06E4' || sign == '\u06E7' || sign == '\u06E8' ||
    '\u06EA' <= sign <= '\u06ED' || '\u08CA' <= sign <= '\u08E1' || '\u08E3' <= sign <= '\u08FF'

# Marks of direction and other signs that nobody sees.
isinvisible(sign::Char) =
    sign == '\u061C' || sign == '\u00AD' || '\u200B' <= sign <= '\u200F' || '\u202A' <= sign <= '\u202E' ||
    '\u2060' <= sign <= '\u2069' || sign == '\uFEFF'

isanyspace(sign::Char) = isspace(sign) || sign == '\u2028' || sign == '\u2029'

# The joined shapes that old programs and PDF files write instead of letters.
isshape(sign::Char) = '\uFB50' <= sign <= '\uFDFF' || '\uFE70' <= sign <= '\uFEFC'

const DIGITS = Dict{Char,Char}(
    ('٠':'٩' .=> '0':'9')..., ('۰':'۹' .=> '0':'9')..., ('０':'９' .=> '0':'9')..., '٫' => '.', '٬' => ',')

const LETTERS = merge(DIGITS, Dict{Char,Char}(
    'آ' => 'ا', 'أ' => 'ا', 'إ' => 'ا', 'ٱ' => 'ا',  # alef with madda, hamza or wasla
    'ى' => 'ي', 'ی' => 'ي', 'ې' => 'ي', 'ئ' => 'ي',  # alef maksura, Persian yeh, yeh with two dots or hamza
    'ؤ' => 'و', 'ک' => 'ك',                          # waw with hamza, Persian kaf
    'ھ' => 'ه', 'ہ' => 'ه', 'ە' => 'ه', 'ة' => 'ه'))  # Urdu hehs, Kurdish ae, teh marbuta

# The normalized text, and for each of its bytes the index of the character it came from.
function fold(text::AbstractString, teh_marbuta::Bool)
    folded = IOBuffer()
    places = Int[]
    after_space = true  # a text does not begin with a space
    for (at, sign) in pairs(text)
        letters = isshape(sign) ? lstrip(Unicode.normalize(string(sign), :NFKC)) : string(sign)
        for letter in letters
            (ismark(letter) || isinvisible(letter)) && continue
            isanyspace(letter) && after_space && continue
            after_space = isanyspace(letter)
            one = after_space ? ' ' : letter == 'ة' && !teh_marbuta ? letter : get(LETTERS, letter, letter)
            append!(places, Iterators.repeated(at, write(folded, one)))
        end
    end
    return String(take!(folded)), places
end

"""
    normalize_arabic(text; teh_marbuta=true) -> String

One spelling of a text, for comparing, grouping and joining. It is not for showing: `فاطمة` comes back as `فاطمه`.

The forms of alef become `ا`, `ى` and `ئ` become `ي`, `ؤ` becomes `و`, letters of Persian and Urdu keyboards become the
Arabic ones, joined shapes become letters, digits become 0-9. Vowel signs, Quran marks and tatweel go, several spaces
become one. Latin letters stay as they are. `teh_marbuta=false` keeps `ة` apart from `ه`.

```jldoctest
julia> normalize_arabic("مُحَمَّـد  أَحْمَد")
"محمد احمد"
```
"""
normalize_arabic(text::AbstractString; teh_marbuta::Bool=true) = String(rstrip(first(fold(text, teh_marbuta)), ' '))

"""
    ArabicWord(word; teh_marbuta=true)
    arabic"word"

A word to look for, whatever its spelling there. It is a pattern for `findfirst`, `findall` and `occursin`, as a `Regex`
is. The word can also be a part of one, or several words.

The ranges are indices of the original text and hold the vowel signs that belong to the word, so `text[range]` is what
stands there. `teh_marbuta=false` keeps `ة` apart from `ه`.

```jldoctest
julia> text = "وصل طلب أحْمَد أمس";

julia> occursin(arabic"احمد", text)
true

julia> text[findfirst(arabic"احمد", text)]
"أحْمَد"
```
"""
struct ArabicWord
    folded::String
    teh_marbuta::Bool
    ArabicWord(word::AbstractString; teh_marbuta::Bool=true) = new(normalize_arabic(word; teh_marbuta), teh_marbuta)
end

"""
    arabic"word"

The same as [`ArabicWord`](@ref)`("word")`.
"""
macro arabic_str(word)
    return ArabicWord(word)
end

function Base.occursin(word::ArabicWord, text::AbstractString)
    return !isempty(word.folded) && occursin(word.folded, first(fold(text, word.teh_marbuta)))
end

function Base.findall(word::ArabicWord, text::AbstractString)
    found = UnitRange{Int}[]
    isempty(word.folded) && return found
    folded, places = fold(text, word.teh_marbuta)
    for hit in findall(word.folded, folded)
        from, to = places[first(hit)], places[last(hit)]
        while to < lastindex(text) && ismark(text[nextind(text, to)])
            to = nextind(text, to)
        end
        # One character can hold several letters (ﷲ), so two hits can share it: the second is dropped.
        (isempty(found) || from > last(last(found))) && push!(found, from:to)
    end
    return found
end

function Base.findfirst(word::ArabicWord, text::AbstractString)
    found = findall(word, text)
    return isempty(found) ? nothing : first(found)
end

"""
    strip_marks(text) -> String

The text without vowel signs, Quran marks and tatweel. The letters stay as they are, so it can be shown.

```jldoctest
julia> strip_marks("الـعَـرَبِيَّة")
"العربية"
```
"""
strip_marks(text::AbstractString) = String(filter(!ismark, text))

"""
    ascii_digits(text) -> String

Arabic and Persian digits as 0-9, with the point and the comma of numbers.

```jldoctest
julia> ascii_digits("١٬٢٥٠٫٧٥")
"1,250.75"
```
"""
ascii_digits(text::AbstractString) = String(map(sign -> get(DIGITS, sign, sign), text))

"""
    arabic_digits(text) -> String

0-9 as Arabic digits.

```jldoctest
julia> arabic_digits("2026")
"٢٠٢٦"
```
"""
arabic_digits(text::AbstractString) = String(map(sign -> '0' <= sign <= '9' ? '٠' + (sign - '0') : sign, text))

"""
    persian_digits(text) -> String

0-9 as Persian digits, which Urdu uses too.

```jldoctest
julia> persian_digits("2026")
"۲۰۲۶"
```
"""
persian_digits(text::AbstractString) = String(map(sign -> '0' <= sign <= '9' ? '۰' + (sign - '0') : sign, text))
