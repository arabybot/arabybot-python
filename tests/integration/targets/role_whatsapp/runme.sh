#!/usr/bin/env bash
# Copyright (c) 2026, ArabyBot <support@arabybot.com>
# GNU General Public License v3.0+ (see LICENSE or https://www.gnu.org/licenses/gpl-3.0.txt)
# SPDX-License-Identifier: GPL-3.0-or-later

# Runs the role for three hosts, and reads what it asked the stand-in for ArabyBot to send.
set -eux

# ansible-test --color would put colour codes between the words of a warning
unset ANSIBLE_FORCE_COLOR
export ANSIBLE_NOCOLOR=1

export CALLS="${OUTPUT_DIR}/calls"
log="${OUTPUT_DIR}/log"
python ../callback_whatsapp/standin.py 28085 "${CALLS}" &
trap 'kill $!' EXIT
sleep 2

: > "${CALLS}"
ansible-playbook -i web1,web2,web3 test.yml --check
test ! -s "${CALLS}"

ansible-playbook -i web1,web2,web3 test.yml -vvv > "${log}" 2>&1 || { cat "${log}"; exit 1; }
# The key does not show, however much Ansible prints
if grep -q abk_test "${log}"; then exit 1; fi
