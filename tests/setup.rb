# The people, the project and the issue settings of the trial. Run with "rails runner".
Setting.rest_api_enabled = '1'
Setting.host_name = 'redmine.example.com'
Setting.protocol = 'https'
Setting.default_language = 'en'

admin = User.find_by_login('admin')
admin.password = admin.password_confirmation = 'trial-of-the-plugin'
admin.must_change_passwd = false
admin.language = 'en'
admin.mail_notification = 'all'
admin.save!

manager = Role.create!(name: 'Trial manager', issues_visibility: 'all',
                       permissions: %i[view_issues add_issues edit_issues add_issue_notes set_notes_private view_private_notes])
reporter = Role.create!(name: 'Trial reporter', issues_visibility: 'all', permissions: %i[view_issues add_issues add_issue_notes])
[manager, reporter].each {|role| role.copy_workflow_rules(Role.find_by!(name: 'Manager'))}
website = Project.create!(name: 'Website', identifier: 'website', enabled_module_names: %w[issue_tracking], trackers: Tracker.all)

{ 'sara' => ['fr', reporter], 'omar' => ['ar', manager], 'nour' => ['en', manager] }.each do |login, (language, role)|
  user = User.new(firstname: login.capitalize, lastname: 'Trial', mail: "#{login}@example.com", language: language, mail_notification: 'all')
  user.login = login
  user.password = user.password_confirmation = 'trial-of-the-plugin'
  user.save!
  Member.create!(project: website, user: user, roles: [role])
end
Member.create!(project: website, user: admin, roles: [manager])

puts "KEYS #{User.where(login: %w[admin sara omar nour]).to_h {|user| [user.login, user.api_key]}.to_json}"
puts "IDS #{User.where(login: %w[admin sara omar nour]).to_h {|user| [user.login, user.id]}.to_json}"
