# frozen_string_literal: true

Redmine::Plugin.register :redmine_whatsapp_notifications do
  name 'WhatsApp notifications'
  author 'ArabyBot'
  author_url 'https://arabybot.com/?lang=en'
  description 'Issue updates and due date reminders on WhatsApp, from your own business number, through the official WhatsApp Business API.'
  version '1.0.0'
  url 'https://arabybot.com/integrations/redmine?lang=en'

  requires_redmine version_or_higher: '6.0.0'

  settings default: { 'key' => '', 'from' => '', 'template' => 'redmine_issue', 'language' => 'en' },
           partial: 'settings/whatsapp_notifications'
end

RedmineWhatsappNotifications.install
