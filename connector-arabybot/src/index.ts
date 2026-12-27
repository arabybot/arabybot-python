import { assert } from '@silverhand/essentials';
import { got, HTTPError, ParseError, RequestError } from 'got';

import type {
  GetConnectorConfig,
  SendMessageFunction,
  CreateConnector,
  SmsConnector,
} from '@logto/connector-kit';
import {
  ConnectorError,
  ConnectorErrorCodes,
  validateConfig,
  ConnectorType,
  TemplateType,
} from '@logto/connector-kit';

import { defaultMetadata, defaultTimeout, endpoint } from './constant.js';
import type { ArabyBotConfig, PublicParameters } from './types.js';
import { arabyBotConfigGuard, arabyBotErrorGuard, arabyBotSuccessGuard } from './types.js';

/**
 * WhatsApp's answer was lost after the message had left (HTTP 202). The code may well have arrived,
 * so this is not reported as a failure: a failure would make people ask for a second code.
 */
const uncertainErrorCode = 'UNCERTAIN';

/** WhatsApp writes `en_US` where Logto writes `en-US`. */
const toLanguageTag = (language: string) => language.replaceAll('_', '-').toLowerCase();

/**
 * The template for a usage type, in the visitor's language when it is configured. Falls back to the
 * generic templates, and then to the first language listed.
 */
export const pickTemplate = (
  templates: ArabyBotConfig['templates'],
  type: string,
  locale?: string
) => {
  const exact = templates.filter(({ usageType }) => usageType === type);
  const candidates =
    exact.length > 0
      ? exact
      : templates.filter(({ usageType }) => usageType === TemplateType.Generic);

  if (!locale) {
    return candidates[0];
  }

  const tag = toLanguageTag(locale);
  const [base] = tag.split('-');

  return (
    candidates.find(({ language }) => toLanguageTag(language) === tag) ??
    candidates.find(({ language }) => toLanguageTag(language).split('-')[0] === base) ??
    candidates[0]
  );
};

const toError = (body: unknown, statusCode?: number) => {
  const error = arabyBotErrorGuard.safeParse(body);

  if (!error.success) {
    return new ConnectorError(ConnectorErrorCodes.InvalidResponse, JSON.stringify(body));
  }

  const { error_code: code, message, message_en: messageEn } = error.data;

  return new ConnectorError(
    statusCode === 429 ? ConnectorErrorCodes.RateLimitExceeded : ConnectorErrorCodes.General,
    `${code}: ${messageEn ?? message ?? 'Unknown error'}`
  );
};

/** Maps any failure of the send request to a ConnectorError. */
const toConnectorError = (error: unknown): ConnectorError => {
  if (error instanceof ConnectorError) {
    return error;
  }

  if (error instanceof HTTPError) {
    const { body: rawBody, statusCode } = error.response;

    if (typeof rawBody !== 'string') {
      return new ConnectorError(
        ConnectorErrorCodes.InvalidResponse,
        `Invalid response raw body type: ${typeof rawBody}`
      );
    }

    try {
      return toError(JSON.parse(rawBody), statusCode);
    } catch {
      return new ConnectorError(ConnectorErrorCodes.InvalidResponse, rawBody);
    }
  }

  // A 200 with a non-JSON body (e.g. a proxy or WAF page).
  if (error instanceof ParseError) {
    return new ConnectorError(ConnectorErrorCodes.InvalidResponse, String(error.response.body));
  }

  if (error instanceof RequestError) {
    return new ConnectorError(
      ConnectorErrorCodes.General,
      `ArabyBot request failed: ${error.message}`
    );
  }

  return new ConnectorError(
    ConnectorErrorCodes.General,
    error instanceof Error ? error.message : String(error)
  );
};

const sendMessage =
  (getConfig: GetConnectorConfig): SendMessageFunction =>
  async (data, inputConfig) => {
    const { to, type, payload } = data;
    const config = inputConfig ?? (await getConfig(defaultMetadata.id));
    validateConfig(config, arabyBotConfigGuard);
    const { sendKey, from, templates } = arabyBotConfigGuard.parse(config);
    const { code, locale } = payload;
    const template = pickTemplate(templates, type, locale);

    assert(
      template,
      new ConnectorError(
        ConnectorErrorCodes.TemplateNotFound,
        `Cannot find template for type: ${type}`
      )
    );

    assert(
      code,
      new ConnectorError(
        ConnectorErrorCodes.InvalidRequestParameters,
        'The verification code is missing from the payload'
      )
    );

    const parameters: PublicParameters = {
      to: to.startsWith('+') ? to : `+${to}`,
      template: template.templateName,
      language: template.language,
      variables: [code],
      buttons: [code],
      ...(from && { from }),
    };

    try {
      // No retries: a second attempt could deliver, and charge, a second message.
      const body: unknown = await got
        .post(endpoint, {
          json: parameters,
          headers: { Authorization: `Bearer ${sendKey}` },
          retry: { limit: 0 },
          timeout: { request: defaultTimeout },
        })
        .json();

      const refusal = arabyBotErrorGuard.safeParse(body);

      if (refusal.success && refusal.data.error_code === uncertainErrorCode) {
        return body;
      }

      if (!arabyBotSuccessGuard.safeParse(body).success) {
        throw toError(body);
      }

      return body;
    } catch (error: unknown) {
      throw toConnectorError(error);
    }
  };

const createArabyBotConnector: CreateConnector<SmsConnector> = async ({ getConfig }) => {
  return {
    metadata: defaultMetadata,
    type: ConnectorType.Sms,
    configGuard: arabyBotConfigGuard,
    sendMessage: sendMessage(getConfig),
  };
};

export default createArabyBotConnector;
