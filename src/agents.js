// The agents to pick from: the protocol's public registry, or this short list when it cannot be reached.
export const registry = 'https://cdn.agentclientprotocol.com/registry/v1/latest/registry.json'

const npx = (id, name, pack, args = []) => ({ id, name, command: 'npx', args: ['-y', pack, ...args], env: {} })

export const known = [
  npx('claude-acp', 'Claude Agent', '@agentclientprotocol/claude-agent-acp'),
  npx('codex-acp', 'Codex CLI', '@agentclientprotocol/codex-acp'),
  npx('gemini', 'Gemini CLI', '@google/gemini-cli', ['--acp']),
  npx('github-copilot-cli', 'GitHub Copilot', '@github/copilot', ['--acp']),
  npx('qwen-code', 'Qwen Code', '@qwen-code/qwen-code', ['--acp']),
]
const first = known.map((agent) => agent.id)

export function fromRegistry(list) {
  const agents = []
  for (const { id, name, description, website, repository, distribution = {} } of list.agents ?? []) {
    const how = distribution.npx ? ['npx', ['-y', distribution.npx.package]] : distribution.uvx ? ['uvx', [distribution.uvx.package]] : null
    if (!how) continue // programs to download are left to the user: rtl-agent-chat -- <command>
    const { args = [], env = {} } = distribution.npx ?? distribution.uvx
    agents.push({ id, name, description, link: website || repository, command: how[0], args: [...how[1], ...args], env })
  }
  const place = (agent) => (first.includes(agent.id) ? first.indexOf(agent.id) : first.length)
  return agents.sort((a, b) => place(a) - place(b) || a.name.localeCompare(b.name))
}

export async function loadAgents(fetcher = fetch) {
  try {
    const answer = await fetcher(registry, { signal: AbortSignal.timeout(5000) })
    if (!answer.ok) return known
    const agents = fromRegistry(await answer.json())
    return agents.length ? agents : known
  } catch {
    return known
  }
}
