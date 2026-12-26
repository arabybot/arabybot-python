"""
    ArabPhone

A phone number that fits the numbering plan of its country. That it is in use is something only the network knows.

- `e164`: the international form, `"+201001234567"`
- `country`: the ISO code of the country, `"EG"`
- `mobile`: whether it is a mobile number; `missing` where the plan gives the same range to mobiles and landlines, some of
  Tunisia and Bahrain

Get one with `parse` or `tryparse`.
"""
struct ArabPhone
    e164::String
    country::String
    mobile::Union{Bool,Missing}
end

Base.print(io::IO, phone::ArabPhone) = print(io, phone.e164)

"""
    ismobile(phone::ArabPhone) -> Bool

Whether the number is certainly a mobile.
"""
ismobile(phone::ArabPhone) = phone.mobile === true

"""
The ISO codes of the 22 countries whose numbers are known.
"""
const COUNTRIES = sort!(collect(keys(PLANS)))

"""
    tryparse(ArabPhone, written; country=nothing) -> Union{ArabPhone,Nothing}
    parse(ArabPhone, written; country=nothing) -> ArabPhone

Read a phone number as people write it: Arabic digits, spaces, brackets and dashes, 00 or + or nothing before the code of
the country, with the 0 dialled at home or without it.

`country` is the ISO code of the country in which the number was written. Without it, only numbers that begin with + or 00
are understood; for those it is not used. When the text is not a number of these countries, or holds two numbers,
`tryparse` gives `nothing` and `parse` throws an `ArgumentError`.

```jldoctest
julia> tryparse(ArabPhone, "٠١٠٠ ١٢٣ ٤٥٦٧"; country="EG")
ArabPhone("+201001234567", "EG", true)

julia> tryparse(ArabPhone, "0100 123 456"; country="EG") === nothing
true
```
"""
function Base.tryparse(
    ::Type{ArabPhone}, written::AbstractString; country::Union{AbstractString,Symbol,Nothing}=nothing)
    found = phone_digits(written)
    found === nothing && return nothing
    digits, international = found
    if !international
        home = country === nothing ? "" : uppercase(String(country))
        if haskey(PLANS, home)
            # As the number is dialled inside the country, or with the code of the country but without +
            plan = PLANS[home]
            tries = [national(digits, plan)]
            startswith(digits, plan.code) && push!(tries, national(chopprefix(digits, plan.code), plan))
            phone = in_plan(tries, home)
            phone === nothing || return phone
        end
        startswith(digits, "00") || return nothing
        digits = chopprefix(digits, "00")
    end
    for (code, plan) in PLANS
        startswith(digits, plan.code) && return in_plan([national(chopprefix(digits, plan.code), plan)], code)
    end
    return nothing
end

function Base.parse(::Type{ArabPhone}, written::AbstractString; country::Union{AbstractString,Symbol,Nothing}=nothing)
    phone = tryparse(ArabPhone, written; country)
    phone === nothing && throw(ArgumentError("not a phone number of an Arab country: $(repr(written))"))
    return phone
end

# The digits of what was written, and whether a + stands before them. Nothing when it is no number, or more than one.
function phone_digits(written::AbstractString)
    line = map(filter(!isinvisible, written)) do sign
        sign == '\n' ? sign :
        isanyspace(sign) ? ' ' :
        sign in ('٫', '٬') ? '_' :
        # A long dash is allowed, but it does not stand between two numbers
        '\u2010' <= sign <= '\u2015' || sign == '\u2212' ? '~' : get(DIGITS, sign, sign)
    end
    line = replace(strip(line, [' ', '\n']), r"^(?:tel|whatsapp|sms): *"i => "")
    occursin(r"^[0-9 ().+~/\\,;|\n-]*$", line) || return nothing
    count(part -> count(isdigit, part) > 6, split(line, r"[/\\,;|\n]| - ")) > 1 && return nothing
    digits = String(filter(isdigit, line))
    return 4 <= length(digits) <= 18 ? (digits, startswith(line, r"[ (]*\+")) : nothing
end

# 0100 123 4567 -> 100 123 4567
function national(digits::AbstractString, plan::Plan)
    plan.trunk && startswith(digits, "0") || return String(digits)
    without = chopprefix(digits, "0")
    return String(occursin(plan.any, digits) && !occursin(plan.any, without) ? digits : without)
end

# The first of these numbers that the plan has. A mobile number goes before any other.
function in_plan(tries::Vector{String}, country::AbstractString)
    plan = PLANS[country]
    for (pattern, mobile) in ((plan.mobile, true), (plan.other, false)), number in tries
        occursin(pattern, number) || continue
        certain = !(mobile && occursin(plan.other, number))
        return ArabPhone("+" * plan.code * number, country, certain ? mobile : missing)
    end
    return nothing
end
