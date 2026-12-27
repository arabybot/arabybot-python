import { TemplateType } from '@logto/connector-kit';

import type { ArabyBotConfig } from './types.js';

export const mockedConfig: ArabyBotConfig = {
  sendKey: 'abk_mocked',
  templates: [
    { usageType: TemplateType.SignIn, templateName: 'logto_sign_in', language: 'en' },
    { usageType: TemplateType.Register, templateName: 'logto_register', language: 'en' },
    { usageType: TemplateType.ForgotPassword, templateName: 'logto_password', language: 'ar' },
    { usageType: TemplateType.Generic, templateName: 'logto_code', language: 'en' },
  ],
};
