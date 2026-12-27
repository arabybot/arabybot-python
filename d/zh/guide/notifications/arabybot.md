# ArabyBot (WhatsApp)

<https://arabybot.com/>

[ArabyBot](https://arabybot.com/) 是一项托管服务，通过官方 WhatsApp Business API 发送 WhatsApp 消息。Shoutrrr 没有为它提供专门的服务，因此需要通过[通用 Webhook](./generic.md) 使用。

您需要一个已连接 WhatsApp 号码的 ArabyBot 账户。

## URL 格式

<span class="bk">generic://app.arabybot.com/api/v1/messages/template?template=json&titlekey=header&messagekey=variables&@authorization=Bearer+**`sendkey`**&$to=**`number`**&$template=**`name`**&$language=**`code`**</span>

## 需要替换的值

- **SendKey** - 发送密钥，在 ArabyBot 控制台的 Developer tools 中创建，以 `abk_` 开头（**必需**）

- **Number** - 接收警报的 WhatsApp 号码，包含国家代码，不带 `+`，例如 `14155550123`（**必需**）

- **Name** - 您的 WhatsApp 模板名称（**必需**）

- **Code** - 该模板的语言代码，例如 `en`（**必需**）

URL 的其他部分请保持不变。如需通知多个号码，请为每个号码添加一个 URL。

## 开始使用

只有使用经 Meta 审核通过的模板，WhatsApp 才能随时送达消息。

1. 在 ArabyBot 控制台创建一个模板，标题和正文各包含一个变量，例如：

   | 部分 | 文本                                              |
   | ---- | ------------------------------------------------- |
   | 标题 | <span v-pre>`{{1}}`</span>                        |
   | 正文 | <span v-pre>`Beszel: {{1}} Please check it.`</span> |

   Beszel 会把警报标题放入模板标题，把消息内容和链接放入正文。

2. 等待模板审核通过。
3. 创建发送密钥，并填写上面的 URL。
4. 使用 Beszel 通知设置中的 **测试 URL** 按钮。

## 示例

::: tip 常见用法
<span class="bk">generic://app.arabybot.com/api/v1/messages/template?template=json&titlekey=header&messagekey=variables&@authorization=Bearer+**`abk_xxxxx`**&$to=**`14155550123`**&$template=**`server_alert`**&$language=**`en`**</span>
:::
