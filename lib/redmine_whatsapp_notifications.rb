# frozen_string_literal: true

# Sends to WhatsApp what Redmine tells people by email about issues.
module RedmineWhatsappNotifications
  ID = 'redmine_whatsapp_notifications'
  API = 'https://app.arabybot.com/api/v1/messages/template'

  class << self
    # Redmine runs init.rb again when it reloads its code in development.
    def install
      add(Mailer.singleton_class, MailerPatch)
      add(Setting.singleton_class, SettingPatch)
      add(UserPreference, PreferencePatch)
      UserPreference.safe_attributes('whatsapp_phone', 'whatsapp_notify')
      Hooks
    end

    def setting(name)
      (Setting.public_send("plugin_#{ID}") || {})[name].to_s.strip
    end

    # The key from config/configuration.yml, or the one written in the settings.
    def key
      key_in_file? ? Redmine::Configuration['whatsapp_arabybot_key'].to_s.strip : Redmine::Ciphering.decrypt_text(setting('key')).to_s
    end

    def key_in_file?
      Redmine::Configuration['whatsapp_arabybot_key'].present?
    end

    def api
      Redmine::Configuration['whatsapp_arabybot_api'].presence || API
    end

    private

    def add(target, patch)
      target.prepend(patch) unless target.include?(patch)
    end
  end
end
