import { z } from 'zod';

import { templateTypeGuard, TemplateType } from '@logto/connector-kit';

/**
 * @doc https://arabybot.com/guides/api-send-whatsapp-template?lang=en
 */

export type PublicParameters = {
  /** The recipient's number with its country code, e.g. `+14155550123`. */
  to: string;
  /** The name of an approved WhatsApp template in the Authentication category. */
  template: string;
  language: string;
  /** Fills the body of the template. */
  variables: string[];
  /** Fills the "Copy code" button of the template. */
  buttons: string[];
  /** One of the account's connected numbers. The main one is used when it is left out. */
  from?: string;
};

/** Body of an accepted message, and of a message that waits its turn in the queue. */
export const arabyBotSuccessGuard = z.object({ success: z.literal(true) }).passthrough();

/** Body of a refusal. `message` is in Arabic and `message_en` in English. */
export const arabyBotErrorGuard = z.object({
  success: z.literal(false),
  error_code: z.string(),
  message: z.string().optional(),
  message_en: z.string().optional(),
});

/**
 * WhatsApp delivers a code only with a template that Meta has approved, so each usage type names a
 * template instead of holding a text. One template may serve all of them.
 */
const requiredTemplateUsageTypes: TemplateType[] = [
  TemplateType.Register,
  TemplateType.SignIn,
  TemplateType.ForgotPassword,
  TemplateType.Generic,
];

const templateGuard = z.object({
  usageType: templateTypeGuard,
  templateName: z.string().min(1),
  language: z.string().min(1).default('en'),
});

export const arabyBotConfigGuard = z.object({
  sendKey: z.string().min(1),
  from: z.string().optional(),
  templates: z.array(templateGuard).refine(
    (templates) =>
      requiredTemplateUsageTypes.every((requiredType) =>
        templates.map((template) => template.usageType).includes(requiredType)
      ),
    (templates) => ({
      message: `Template with UsageType (${requiredTemplateUsageTypes
        .filter(
          (requiredType) => !templates.map((template) => template.usageType).includes(requiredType)
        )
        .join(', ')}) should be provided!`,
    })
  ),
});

export type ArabyBotConfig = z.infer<typeof arabyBotConfigGuard>;
