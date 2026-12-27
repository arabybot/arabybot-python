import nock from 'nock';

import { ConnectorError, ConnectorErrorCodes, TemplateType } from '@logto/connector-kit';

import { defaultMetadata, endpoint } from './constant.js';
import createConnector, { pickTemplate } from './index.js';
import { mockedConfig } from './mock.js';
import type { ArabyBotConfig } from './types.js';
import { arabyBotConfigGuard } from './types.js';

const getConfig = vi.fn();
const url = new URL(endpoint);
const okBody = {
  success: true,
  id: 7,
  message_id: 'wamid.abc',
  status: 'accepted',
  to: '14155550123',
};
const message = {
  to: '14155550123',
  type: TemplateType.Generic,
  payload: { code: '482913' },
};

const createSendMessage = async () => {
  const connector = await createConnector({ getConfig });

  return connector.sendMessage;
};

describe('ArabyBot connector', () => {
  beforeAll(() => {
    nock.disableNetConnect();
  });

  afterAll(() => {
    nock.enableNetConnect();
  });

  beforeEach(() => {
    getConfig.mockReset();
    getConfig.mockResolvedValue(mockedConfig);
  });

  afterEach(() => {
    nock.cleanAll();
  });

  it('init without throwing errors', async () => {
    await expect(createConnector({ getConfig })).resolves.not.toThrow();
  });

  describe('config guard', () => {
    it('accepts the default templates of the form', () => {
      const templates = defaultMetadata.formItems?.find(({ key }) => key === 'templates');
      expect(() =>
        arabyBotConfigGuard.parse({ sendKey: 'abk_1', templates: templates?.defaultValue })
      ).not.toThrow();
    });

    it('requires the four basic templates', () => {
      expect(() =>
        arabyBotConfigGuard.parse({ sendKey: 'abk_1', templates: mockedConfig.templates.slice(1) })
      ).toThrow('SignIn');
    });

    it.each([
      ['an empty send key', { sendKey: '', templates: mockedConfig.templates }],
      [
        'an empty template name',
        {
          sendKey: 'abk_1',
          templates: [
            ...mockedConfig.templates,
            { usageType: TemplateType.BindMfa, templateName: '', language: 'en' },
          ],
        },
      ],
    ])('rejects %s', (_, config) => {
      expect(() => arabyBotConfigGuard.parse(config)).toThrow();
    });
  });

  describe('pickTemplate()', () => {
    const templates: ArabyBotConfig['templates'] = [
      { usageType: TemplateType.SignIn, templateName: 'sign_in', language: 'en' },
      { usageType: TemplateType.SignIn, templateName: 'sign_in', language: 'ar' },
      { usageType: TemplateType.SignIn, templateName: 'sign_in', language: 'pt_BR' },
      { usageType: TemplateType.Generic, templateName: 'code', language: 'en' },
      { usageType: TemplateType.Generic, templateName: 'code', language: 'ar' },
    ];

    it.each([
      [undefined, 'en'],
      ['ar', 'ar'],
      ['ar-EG', 'ar'],
      ['pt-BR', 'pt_BR'],
      ['pt-PT', 'pt_BR'],
      ['ja', 'en'],
    ])('locale %s -> %s', (locale, language) => {
      expect(pickTemplate(templates, TemplateType.SignIn, locale)).toEqual({
        usageType: TemplateType.SignIn,
        templateName: 'sign_in',
        language,
      });
    });

    it('falls back to the generic templates, in the same language', () => {
      expect(pickTemplate(templates, TemplateType.BindMfa, 'ar')).toMatchObject({
        templateName: 'code',
        language: 'ar',
      });
    });

    it('returns undefined without any template', () => {
      expect(pickTemplate([], TemplateType.SignIn, 'ar')).toBeUndefined();
    });
  });

  describe('sendMessage()', () => {
    it('sends the code to the template body and to its button', async () => {
      const sendMessage = await createSendMessage();
      const scope = nock(url.origin, { reqheaders: { authorization: 'Bearer abk_mocked' } })
        .post(url.pathname, {
          to: '+14155550123',
          template: 'logto_code',
          language: 'en',
          variables: ['482913'],
          buttons: ['482913'],
        })
        .reply(200, okBody);

      await expect(sendMessage(message)).resolves.toEqual(okBody);
      expect(scope.isDone()).toBe(true);
    });

    it('sends from the configured number', async () => {
      const sendMessage = await createSendMessage();
      const scope = nock(url.origin)
        .post(url.pathname, (body) => body.from === '+201000000000' && body.to === '+14155550123')
        .reply(200, okBody);

      await sendMessage(
        { ...message, to: '+14155550123' },
        { ...mockedConfig, from: '+201000000000' }
      );
      expect(scope.isDone()).toBe(true);
    });

    it('leaves an empty from number out', async () => {
      const sendMessage = await createSendMessage();
      const scope = nock(url.origin)
        .post(url.pathname, (body) => !('from' in body))
        .reply(200, okBody);

      await sendMessage(message, { ...mockedConfig, from: '' });
      expect(scope.isDone()).toBe(true);
    });

    it.each([
      ['in the queue', 200, { ...okBody, status: 'queued', message_id: null }],
      [
        'when the answer of WhatsApp was lost',
        202,
        { success: false, error_code: 'UNCERTAIN', message: '-', message_en: 'WhatsApp stopped' },
      ],
    ])('does not report a failure %s', async (_, status, body) => {
      const sendMessage = await createSendMessage();
      nock(url.origin).post(url.pathname).reply(status, body);

      await expect(sendMessage(message)).resolves.toEqual(body);
    });

    it.each([
      [404, 'TEMPLATE_NOT_FOUND', ConnectorErrorCodes.General],
      [429, 'TOO_MANY_REQUESTS', ConnectorErrorCodes.RateLimitExceeded],
    ])('reports HTTP %d %s in English', async (status, code, connectorCode) => {
      const sendMessage = await createSendMessage();
      nock(url.origin)
        .post(url.pathname)
        .reply(status, { success: false, error_code: code, message: 'عربي', message_en: 'Why.' });

      await expect(sendMessage(message)).rejects.toStrictEqual(
        new ConnectorError(connectorCode, `${code}: Why.`)
      );
    });

    it('does not try again after a server error', async () => {
      const sendMessage = await createSendMessage();
      const scope = nock(url.origin).post(url.pathname).reply(503, 'busy');
      const second = nock(url.origin).post(url.pathname).reply(200, okBody);

      await expect(sendMessage(message)).rejects.toStrictEqual(
        new ConnectorError(ConnectorErrorCodes.InvalidResponse, 'busy')
      );
      expect(scope.isDone()).toBe(true);
      expect(second.isDone()).toBe(false);
    });

    it.each([
      ['a page instead of JSON', '<html></html>', '<html></html>'],
      ['an unknown body', '{"ok":1}', '{"ok":1}'],
    ])('rejects %s', async (_, reply, text) => {
      const sendMessage = await createSendMessage();
      nock(url.origin).post(url.pathname).reply(200, reply);

      await expect(sendMessage(message)).rejects.toStrictEqual(
        new ConnectorError(ConnectorErrorCodes.InvalidResponse, text)
      );
    });

    it('reports a network failure', async () => {
      const sendMessage = await createSendMessage();
      nock(url.origin).post(url.pathname).replyWithError('socket hang up');

      await expect(sendMessage(message)).rejects.toMatchObject({
        code: ConnectorErrorCodes.General,
      });
    });

    it('needs a code', async () => {
      const sendMessage = await createSendMessage();

      await expect(sendMessage({ ...message, payload: {} })).rejects.toMatchObject({
        code: ConnectorErrorCodes.InvalidRequestParameters,
      });
    });
  });
});
