import * as React from "react"

type Rule = {
  kind: "block" | "code" | "link" | "ltr" | "bold" | "italic" | "strike"
  find: RegExp
}

// In this order when two begin at the same place.
const RULES: readonly Rule[] = [
  { kind: "block", find: /```([\s\S]+?)```/ },
  { kind: "code", find: /`([^`\n]+)`/ },
  {
    kind: "link",
    find: /(https?:\/\/[^\s<>"'،؛]*[^\s<>"'.,!?،؛؟)\]])/,
  },
  // Phone numbers, dates and order numbers with dashes. Inside Arabic they come
  // out back to front unless they are kept apart from the words around them.
  { kind: "ltr", find: /(\+?[0-9٠-٩](?:[ ()/:.-]{0,2}[0-9٠-٩]){5,17})/ },
  { kind: "bold", find: mark("\\*") },
  { kind: "italic", find: mark("_") },
  { kind: "strike", find: mark("~") },
]

/** *like this*, but not 2*3*4 and not * like this *. */
function mark(sign: string) {
  return new RegExp(
    `(?<![\\p{L}\\p{N}])${sign}(?=\\S)([^\\n]+?)(?<=\\S)${sign}(?![\\p{L}\\p{N}])`,
    "u"
  )
}

// Slots are written into the text as private characters, one each.
const SLOT = 0xe000
const SLOTS = /([\uE000-\uF8FF])/

/** The character that stands for slots[index] in the text. */
export const slotMark = (index: number) => String.fromCharCode(SLOT + index)

type Slots = readonly React.ReactNode[]

/**
 * A chat message as people write it on WhatsApp: *bold*, _italic_, ~struck~,
 * `code`, links, and phone numbers that keep their order inside Arabic.
 * The slots are nodes to put inside the text, where slotMark(0), (1) ... stand.
 */
export function formatMessage(text: string, slots: Slots = []): React.ReactNode[] {
  const nodes: React.ReactNode[] = []
  let rest = text

  while (rest) {
    let first: { rule: Rule; match: RegExpExecArray } | null = null
    for (const rule of RULES) {
      const match = rule.find.exec(rest)
      if (match && (!first || match.index < first.match.index)) {
        first = { rule, match }
      }
    }
    const plain = first ? rest.slice(0, first.match.index) : rest
    for (const piece of fillSlots(plain, slots)) {
      nodes.push(
        typeof piece === "string" ? (
          piece
        ) : (
          <React.Fragment key={nodes.length}>{piece}</React.Fragment>
        )
      )
    }
    if (!first) break
    nodes.push(
      <React.Fragment key={nodes.length}>
        {nodeOf(first.rule.kind, first.match[1], slots)}
      </React.Fragment>
    )
    rest = rest.slice(first.match.index + first.match[0].length)
  }

  return nodes
}

function fillSlots(text: string, slots: Slots): React.ReactNode[] {
  return text
    .split(SLOTS)
    .filter(Boolean)
    .map((piece) =>
      SLOTS.test(piece) ? slots[piece.charCodeAt(0) - SLOT] : piece
    )
}

function nodeOf(kind: Rule["kind"], inner: string, slots: Slots): React.ReactNode {
  switch (kind) {
    case "block":
    case "code":
      return (
        <code dir="auto" className="font-mono text-[0.92em]">
          {fillSlots(inner, slots).map((piece, index) => (
            <React.Fragment key={index}>{piece}</React.Fragment>
          ))}
        </code>
      )
    case "link":
      // An address with a hole in it cannot be opened yet.
      return SLOTS.test(inner) ? (
        <span dir="ltr" className="[overflow-wrap:anywhere] underline underline-offset-2">
          {fillSlots(inner, slots).map((piece, index) => (
            <React.Fragment key={index}>{piece}</React.Fragment>
          ))}
        </span>
      ) : (
        <a
          href={inner}
          dir="ltr"
          target="_blank"
          rel="noopener noreferrer"
          className="[overflow-wrap:anywhere] underline underline-offset-2"
        >
          {inner}
        </a>
      )
    case "ltr":
      return (
        <bdi dir="ltr" className="whitespace-nowrap">
          {inner}
        </bdi>
      )
    case "bold":
      return (
        <strong className="font-semibold">{formatMessage(inner, slots)}</strong>
      )
    case "italic":
      return <em>{formatMessage(inner, slots)}</em>
    case "strike":
      return <s>{formatMessage(inner, slots)}</s>
  }
}
