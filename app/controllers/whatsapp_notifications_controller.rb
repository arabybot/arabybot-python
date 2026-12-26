# frozen_string_literal: true

# "Send a test to my number", from the plugin's settings.
class WhatsappNotificationsController < ApplicationController
  before_action :require_admin

  def try
    phone = RedmineWhatsappNotifications::Phone.parse(User.current.pref.whatsapp_phone)

    if phone.nil?
      flash[:error] = l(:error_whatsapp_no_number)
    elsif (problem = RedmineWhatsappNotifications::Gateway.deliver(phone, Setting.app_title, l(:text_whatsapp_test, url: home_url)))
      flash[:error] = l(:error_whatsapp_not_sent, reason: problem)
    else
      flash[:notice] = l(:notice_whatsapp_sent, phone: "+#{phone}")
    end

    redirect_to plugin_settings_path(RedmineWhatsappNotifications::ID)
  end
end
