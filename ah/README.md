# Domain names

People do not type `example.com` into a form. They paste `https://www.example.com/contact`, they write `مثال.السعودية` or
`bücher.example`, they leave out the `.com` or they give their email address. This package takes the domain name out of what
was typed, checks it, gives the `xn--` form that DNS needs, and says what is wrong if something is.

```sh
elm install arabyhost/elm-domain-name
```

```elm
import DomainName


view : Model -> Html Msg
view model =
    case DomainName.fromString model.typed of
        Ok name ->
            button [ onClick (Search (DomainName.toAscii name)) ]
                [ text ("Look up " ++ DomainName.toString name) ]

        Err DomainName.Empty ->
            text ""

        Err problem ->
            p [ class "problem" ] [ text (DomainName.problemToString problem) ]
```

`DomainName` is an opaque type. A function that takes one never gets a name that was not checked.

| Typed | Result |
|---|---|
| `https://www.Example.com/contact?x=1` | `www.example.com` |
| `example.com:8080` | `example.com` |
| `Bücher.example` | `bücher.example`, for DNS `xn--bcher-kva.example` |
| `مثال.السعودية` | `مثال.السعودية`, for DNS `xn--mgbh0fb.xn--mgberp4a5d4ar` |
| `例え。テスト` | `例え.テスト`, for DNS `xn--r8jz45g.xn--zckzah` |
| `xn--mgbh0fb.xn--mgberp4a5d4ar` | `مثال.السعودية` |
| `example` | `Err NoExtension` |
| `sara@example.com` | `Err Email` |
| `192.168.1.1` | `Err IpAddress` |
| `my shop.com` | `Err (NotAllowed ' ')` |
| `-shop.com` | `Err (HyphenAtEdge "-shop")` |

`problemToString` has a sentence in English for each problem. For another language, write a `case` of your own.

## The rules

Names outside ASCII follow IDNA 2008: IANA's table of allowed characters (Unicode 12), Punycode (RFC 3492), the rules for names from right
to left (RFC 5893) and Unicode normalization. That makes the package strict where browsers are generous:

- Emoji and symbols are refused. A few extensions sell such names, but the standard leaves them out.
- Arabic vowel signs and the joiners that nobody sees are refused inside a name, because two names would look the same.
- Hyphens in the third and fourth place are refused, unless the name is a correct `xn--` form.

It does not know which extensions exist or which have two parts, as `co.uk`. Those lists change every week, so they belong on
a server. It also does not know whether a name is taken.

The tables make the compiled code larger: about 10 kB after `elm make --optimize`, minification and gzip.

## Tests

`elm-test` runs the examples of the documentation and more. The script in `compare` writes 40,000 names in 16 scripts and
compares each answer with those of Node and of the [idna](https://pypi.org/project/idna/) library for Python. No name that is
accepted here has another ASCII form there. A name that is refused here is refused there too, or it falls under a rule that
the script names.

To try single names in the browser there is a [Punycode converter](https://arabyhost.com/en/tools/punycode-converter/).

Written with the help of an AI assistant. Questions and faults: open an issue.

Made by [ArabyHost](https://arabyhost.com/en/), web hosting and domain names, from Cairo.
