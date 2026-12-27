# RTL Agent Chat

[العربية](README.ar.md)

Chat with Claude Code, Codex, Gemini CLI and other coding agents in Arabic, Persian, Hebrew or Urdu. Terminals and most editors
show these languages broken or run every line from the left, and a command in the middle of a sentence loses its order. This is a
page in the browser of your own computer where the text runs from the right, the code runs from the left, and both can be read.

![A conversation in Arabic: the plan, a changed file, a command waiting for permission](docs/ask-ar.png)

```sh
cd my-project
npx github:arabybot/rtl-agent-chat
```

The page opens, you pick the agent, and it works in that folder. You need Node.js 20 or newer, Git, and the account you already use
with the agent. The program itself has no dependencies.

## Which agents

Every agent that speaks the [Agent Client Protocol](https://agentclientprotocol.com). The list on the first page comes from the
protocol's public registry: Claude Agent, Codex, Gemini CLI, GitHub Copilot, Qwen Code, Cline, Kimi Code and others that start
with `npx` or `uvx`. Start any other one with its own command:

```sh
npx github:arabybot/rtl-agent-chat -- goose acp
npx github:arabybot/rtl-agent-chat -- opencode acp
```

## What the page does with your language

- Each paragraph, list, table and heading runs in the direction of its words, not of its first letter. `README.md ملف الشرح` is an
  Arabic line although it begins in English.
- Commands, file names and English names inside a right-to-left line stay in one piece: `npm test -- --watch=false`, `C++`,
  `src/app.js:12`. So do dates and numbers with signs.
- Code blocks and changed files run from the left. In changed text files (`.md`, `.txt` and the like) every line runs in its own
  direction.
- The box you write in turns as you type.
- Buttons and messages of the page are in Arabic, English or French. The agent's own words for an unusual permission stay visible
  under the translated button.

It also shows what these agents can do: plans, tools and their output, changed files, permission requests, questions with a form,
slash commands, pictures you paste, the model and mode the agent offers, and earlier conversations if the agent keeps them.

## Options

```
rtl-agent-chat [folder] [options] [-- command and its arguments]

folder           the project the agent works in (default: this folder)
--agent <id>     start this agent at once, such as claude-acp, codex-acp or gemini
--port <number>  the port of the page (default: a free one)
--no-open        only print the address of the page
```

## Privacy and safety

- The page is served on `127.0.0.1` only, and opens only with the random key in the address that the terminal prints. Requests from
  other websites are refused.
- Your messages go to the agent you started and from there to the company behind it, as in the terminal. Nothing is sent to us, and
  the program keeps no copy of the conversation.
- At the start it reads the public list of agents from `cdn.agentclientprotocol.com`. Without a connection it offers a short list of
  its own.
- The agent works with your rights on your computer. When it asks before it runs a command or changes a file, the page shows the
  whole command and waits for you. Whether it asks is a setting of the agent.

## The direction code on its own

`public/direction.js` has no dependencies and knows nothing about agents:

```js
directionOf('README.md ملف الشرح')   // 'rtl'
isolate('شغّل npm test -- --watch الآن') // [['شغّل ', false], ['npm test -- --watch', true], [' الآن', false]]
```

Wrap the parts marked `true` in `<bdi dir="ltr">`. You can try it with your own text on
[our page about this program](https://arabybot.com/tools/rtl-agent-chat?lang=en).

## License

MIT, by [ArabyBot](https://arabybot.com). Claude, Codex, Gemini and the other names belong to their owners, who have no part in this
project.
