import type { ConnectorMetadata } from '@logto/connector-kit';
import { ConnectorConfigFormItemType, TemplateType } from '@logto/connector-kit';

export const endpoint = 'https://app.arabybot.com/api/v1/messages/template';

/** The API waits for WhatsApp's own answer before it replies. */
export const defaultTimeout = 15_000;

export const defaultMetadata: ConnectorMetadata = {
  id: 'arabybot-short-message-service',
  target: 'arabybot',
  platform: null,
  name: {
    en: 'ArabyBot (WhatsApp)',
  },
  logo: './logo.png',
  logoDark: null,
  description: {
    en: 'ArabyBot sends verification codes on WhatsApp from your own number, through the official WhatsApp Business Platform.',
  },
  readme: './README.md',
  formItems: [
    {
      key: 'sendKey',
      label: 'Send key',
      type: ConnectorConfigFormItemType.Text,
      required: true,
      isConfidential: true,
      placeholder: 'abk_...',
      tooltip: 'Create it under Developer tools in the ArabyBot dashboard.',
    },
    {
      key: 'from',
      label: 'From number',
      type: ConnectorConfigFormItemType.Text,
      required: false,
      placeholder: '+14155550123',
      tooltip: 'Only needed when more than one WhatsApp number is connected to the account.',
    },
    {
      key: 'templates',
      label: 'Templates',
      type: ConnectorConfigFormItemType.Json,
      required: true,
      defaultValue: [
        TemplateType.SignIn,
        TemplateType.Register,
        TemplateType.ForgotPassword,
        TemplateType.Generic,
        TemplateType.OrganizationInvitation,
        TemplateType.UserPermissionValidation,
        TemplateType.BindNewIdentifier,
        TemplateType.MfaVerification,
        TemplateType.BindMfa,
      ].map((usageType) => ({ usageType, templateName: 'arabybot_login_code', language: 'en' })),
    },
  ],
};
