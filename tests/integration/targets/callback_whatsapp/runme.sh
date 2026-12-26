#!/usr/bin/env bash
# Copyright (c) 2026, ArabyBot <support@arabybot.com>
# GNU General Public License v3.0+ (see LICENSE or https://www.gnu.org/licenses/gpl-3.0.txt)
# SPDX-License-Identifier: GPL-3.0-or-later

# Runs playbooks with the callback, and reads what it asked the stand-in for ArabyBot to send.
set -eux

# ansible-test --color would put colour codes between the words of a warning
unset ANSIBLE_FORCE_COLOR
export ANSIBLE_NOCOLOR=1

calls="${OUTPUT_DIR}/calls"
log="${OUTPUT_DIR}/log"
python standin.py 28084 "${calls}" &
trap 'kill $!' EXIT
sleep 2

export ANSIBLE_CALLBACKS_ENABLED=arabybot.notify.whatsapp
export ARABYBOT_API_URL=http://127.0.0.1:28084/
export ARABYBOT_KEY=abk_test
export ARABYBOT_PHONES=201001234567,966501234567
export ARABYBOT_TEMPLATE=server_alert

# run <exit code> <playbook> <option>...
run() {
  expected=$1
  shift
  code=0
  : > "${calls}"
  ansible-playbook -i inventory.yml "$@" > "${log}" 2>&1 || code=$?
  cat "${log}"
  test "${code}" = "${expected}"
  # Ansible breaks its warnings into lines
  tr -s '\n ' ' ' < "${log}" > "${log}.flat"
}

# Five hosts out of six, two reasons, one message
run 4 fails.yml
python check.py "${calls}" "fails.yml failed on 5 of 6 hosts" \
  "web1, web2, web3 and 1 more: Restart nginx: Unable to start service nginx: the port 80 is taken; db1: unreachable"
if grep -q 'WhatsApp message' "${log}.flat"; then exit 1; fi

run 2 secret.yml
python check.py "${calls}" "secret.yml failed on 1 of 1 host" "web1: Create the user: the error text is hidden by no_log"

run 2 loop.yml
python check.py "${calls}" "loop.yml failed on 1 of 1 host" "web1: Install the packages: No package ngnix available"

export ARABYBOT_REASON=false
run 2 loop.yml
python check.py "${calls}" "loop.yml failed on 1 of 1 host" "web1: Install the packages"
unset ARABYBOT_REASON

# A run that goes well says nothing, unless it is asked to
run 0 works.yml
test ! -s "${calls}"
export ARABYBOT_SEND_ON=always
run 0 works.yml
python check.py "${calls}" "works.yml finished on 2 hosts" "2 tasks changed something"
unset ARABYBOT_SEND_ON

# Check mode says nothing at all
run 2 secret.yml --check
test ! -s "${calls}"

# What goes wrong is a warning. It holds the reason, and never the key
export ARABYBOT_KEY=abk_wrong
run 2 secret.yml
grep -q 'The WhatsApp message to 2010...567 was not sent: INVALID_KEY: The API key is not valid.' "${log}.flat"
if grep -q abk_wrong "${log}"; then exit 1; fi
export ARABYBOT_KEY=abk_test

# An API that is busy for a moment is asked once more, with the same reference
export ARABYBOT_TEMPLATE=busy
export ARABYBOT_PHONES=201001234567
run 2 secret.yml
test "$(grep -c '"answered": 503' "${calls}")" = 1
test "$(grep -c '"answered": 200' "${calls}")" = 1
export ARABYBOT_TEMPLATE=server_alert

export ARABYBOT_PHONES=01001234567
run 2 secret.yml
grep -q 'No WhatsApp message will be sent: 01001234567 is not a phone number' "${log}.flat"
test ! -s "${calls}"

# The settings from ansible.cfg, and the key from a file
unset ARABYBOT_KEY ARABYBOT_PHONES ARABYBOT_TEMPLATE
printf 'abk_test\n' > "${OUTPUT_DIR}/key"
cat > "${OUTPUT_DIR}/ansible.cfg" << CFG
[callback_arabybot_whatsapp]
api_key_file = ${OUTPUT_DIR}/key
phones = 201001234567 , 201001234567
template = server_alert
language = ar
sender = 201112223334
CFG
export ANSIBLE_CONFIG="${OUTPUT_DIR}/ansible.cfg"
run 2 secret.yml
test "$(wc -l < "${calls}")" = 1
grep '"language": "ar"' "${calls}" | grep -q '"from": "201112223334"'

rm "${OUTPUT_DIR}/key"
run 2 secret.yml
grep -q 'No WhatsApp message will be sent: the key file cannot be read' "${log}.flat"
