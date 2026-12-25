import { generateText, type ToolSet } from 'ai';
import { arabyBotTools, phoneTool } from '../index.js';

const tools = arabyBotTools({ recipients: ['966501234567'], templates: ['order_shipped'] });
const set: ToolSet = tools;
arabyBotTools({ recipients: async (number: string) => number.startsWith('966') });
const approvedOnly = arabyBotTools({ recipients: 'any', key: 'abk_…', from: '201001234567', texts: false });
// @ts-expect-error texts are off, so there is no text tool
approvedOnly.sendWhatsappText;
// @ts-expect-error recipients is not optional
arabyBotTools({ key: 'abk_…' });

export async function run() {
  const { toolResults } = await generateText({ model: 'openai/gpt-5-mini', prompt: 'Tell Sara that order 1042 is on its way.', tools });
  for (const result of toolResults) {
    if (!result.dynamic && result.toolName === 'sendWhatsappTemplate' && 'status' in result.output) console.log(result.output.status);
  }
  return { set, reader: phoneTool() };
}
