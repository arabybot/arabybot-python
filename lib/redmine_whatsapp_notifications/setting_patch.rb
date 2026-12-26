# frozen_string_literal: true

module RedmineWhatsappNotifications
  # The settings page never shows the saved key. An empty field keeps it, and the box beside it removes it.
  module SettingPatch
    def plugin_redmine_whatsapp_notifications=(value)
      value = value.to_h.stringify_keys
      remove = value.delete('remove_key') == '1'
      new_key = value['key'].to_s.strip

      value['key'] =
        if new_key.present?
          Redmine::Ciphering.encrypt_text(new_key)
        elsif remove
          ''
        else
          RedmineWhatsappNotifications.setting('key')
        end

      super
    end
  end
end
