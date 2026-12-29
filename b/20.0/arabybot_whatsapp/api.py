"""The three calls this module makes to ArabyBot: https://arabybot.com/developers?lang=en"""
import logging
import re

import requests

_logger = logging.getLogger(__name__)

BASE = 'https://app.arabybot.com/api/v1'

LATER = 'later'          # No answer or too many requests: try again later.
ACCOUNT = 'account'      # The key, the plan or the number: every message would be refused the same way.
UNCERTAIN = 'uncertain'  # The message may have arrived: sending it again could deliver it twice.
REFUSED = 'refused'      # This message is refused for good.


class ArabyBotError(Exception):
    def __init__(self, kind, reason, message):
        super().__init__(message)
        self.kind = kind
        self.reason = reason


def digits(number):
    return re.sub(r'\D+', '', number or '')


def http(method, url, key, body):
    """The status, 0 when there was no connection, and the answer."""
    try:
        answer = requests.request(method, url, json=body, timeout=(5, 20), allow_redirects=False,
                                  headers={'Authorization': 'Bearer ' + key, 'Accept': 'application/json'})
    except requests.RequestException as error:
        # The same reference is sent with the next try, so a message that did leave does not leave twice.
        _logger.info('ArabyBot could not be reached: %s', type(error).__name__)
        return 0, None
    try:
        return answer.status_code, answer.json()
    except ValueError:
        return answer.status_code, None


def call(base, key, method, path, body=None):
    key = (key or '').strip()
    if not key:
        raise ArabyBotError(ACCOUNT, 'NO_KEY', 'No send key.')
    status, answer = http(method, (base or BASE).rstrip('/') + path, key, body)
    said = answer.get('message_en') if isinstance(answer, dict) else None
    if status == 202:
        raise ArabyBotError(UNCERTAIN, 'UNCERTAIN', said or 'WhatsApp stopped answering: the message may have arrived.')
    if status in (0, 429) or status >= 500 or not isinstance(answer, dict):
        raise ArabyBotError(LATER, 'TOO_MANY' if status == 429 else 'NO_ANSWER',
                            said or 'ArabyBot did not answer (%s).' % ('HTTP %s' % status if status else 'no connection'))
    if status >= 400 or not answer.get('success'):
        code = str(answer.get('error_code') or 'HTTP_%s' % status)
        kind = REFUSED
        if status in (401, 402) or code in ('API_OFF', 'NOT_IN_PLAN', 'NO_NUMBER', 'NUMBER_NOT_ALLOWED'):
            kind = ACCOUNT
        elif code == 'TEMPLATE_NOT_APPROVED' and answer.get('template_status') == 'PENDING':
            kind = LATER
        raise ArabyBotError(kind, code, said or 'ArabyBot refused the request (%s).' % code)
    return answer


def templates(base, key, number=''):
    """Every template this module can fill, by name and then by language.

    Templates that need a picture, a place or the end of a button's link are left out, and so are login codes.
    """
    answer = call(base, key, 'GET', '/templates' + ('?from=' + digits(number) if number else ''))
    found = {}
    for one in answer.get('templates') or []:
        example = one.get('example') or {}
        variables = example.get('variables') or []
        header = example.get('header')
        file = isinstance(header, dict) and bool(header.get('filename'))
        known = {'to', 'template', 'language', 'variables'} | ({'header'} if file else set())
        if set(example) - known or one.get('status') not in ('APPROVED', 'PENDING') or (one.get('category') or '').upper() == 'AUTHENTICATION':
            continue
        found.setdefault(str(one['name']), {})[str(one['language'])] = {
            'status': one['status'], 'body': one.get('body') or '', 'file': file, 'count': len(variables),
            'names': list(variables) if isinstance(variables, dict) else [],
        }
    return found
