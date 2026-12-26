# frozen_string_literal: true

Rails.application.routes.draw do
  post 'whatsapp_notifications/test', to: 'whatsapp_notifications#try', as: 'whatsapp_notifications_test'
end
