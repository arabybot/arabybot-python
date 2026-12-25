import type { Tool } from 'ai';
import type { ArabyBot } from '@arabybot/sdk';

export interface ArabyBotToolsOptions {
  /** Your ArabyBot send key (abk_…). Default: the ARABYBOT_SEND_KEY environment variable. */
  key?: string;
  /**
   * Who the agent may write to: phone numbers with their country codes, a function that gets the number as digits
   * and answers true or false, or 'any'.
   */
  recipients: string[] | ((number: string) => boolean | Promise<boolean>) | 'any';
  /** The only templates the agent may see and send. Default: every approved template. */
  templates?: string[];
  /** Whether the agent may write free texts inside the 24-hour window. Default: true. */
  texts?: boolean;
  /** The WhatsApp number to send from, when the account has more than one. */
  from?: string;
  /** A client you already made, instead of a key. */
  client?: ArabyBot;
}

/** What a tool answers when it refuses or fails. The model reads it and can try again. */
export interface Refusal { error: string; code?: string }

export interface Template { name: string; language: string; category: string; body: string }
export interface Sent { id: number; to: string; status: string; duplicate?: true }
export interface PhoneNumber { valid: boolean; reason?: string; type?: string; country?: string; e164?: string; international?: string }

export type ArabyBotTools = {
  whatsappTemplates: Tool<Record<string, never>, { templates: Template[] } | Refusal>;
  sendWhatsappTemplate: Tool<{ to: string; template: string; language?: string; variables?: string[] }, Sent | Refusal>;
  whatsappMessageStatus: Tool<{ id: number }, { id: number; to: string; status: string; updated_at: string; error?: unknown } | Refusal>;
  readPhoneNumber: Tool<{ number: string; country?: string }, PhoneNumber | Refusal>;
};
export type WithTexts = { sendWhatsappText: Tool<{ to: string; text: string }, Sent | Refusal> };

/** WhatsApp tools for the AI SDK, over the official WhatsApp Business API. */
export declare function arabyBotTools(options: ArabyBotToolsOptions & { texts: false }): ArabyBotTools;
export declare function arabyBotTools(options: ArabyBotToolsOptions): ArabyBotTools & WithTexts;

/** Only the phone number reader. Needs no key. */
export declare function phoneTool(): ArabyBotTools['readPhoneNumber'];
