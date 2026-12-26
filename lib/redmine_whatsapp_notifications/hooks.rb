# frozen_string_literal: true

module RedmineWhatsappNotifications
  # The two fields in "My account" and in the page where an administrator edits a person.
  class Hooks < Redmine::Hook::ViewListener
    render_on :view_my_account_preferences, partial: 'whatsapp_notifications/preferences'
    render_on :view_users_form_preferences, partial: 'whatsapp_notifications/preferences'
  end
end
