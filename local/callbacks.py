"""Server-side callback outbox. No credentials or contact details in logs."""
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from email.utils import formatdate
from http.client import HTTPConnection
import ipaddress
import json
import os
from pathlib import Path
import smtplib
import socket
import ssl
import time

SETTINGS = Path('/settings/notifications.txt')
RECIPIENT = 'zakaz@rpkreklama59.ru'
SLOTS = {'any': 'В рабочее время', '09-12': '09:00–12:00', '12-15': '12:00–15:00', '15-18': '15:00–18:00'}


def settings():
    values = {}
    if SETTINGS.exists():
        for line in SETTINGS.read_text(encoding='utf-8-sig').splitlines():
            if line.strip() and not line.lstrip().startswith('#') and '=' in line:
                key, value = line.split('=', 1)
                values[key.strip()] = value.strip()
    return values


def post(connection, path, body, headers=None):
    try:
        connection.request('POST', path, json.dumps(body).encode(),
                           {'Content-Type': 'application/json', **(headers or {})})
        response = connection.getresponse()
        if response.status not in (200, 204):
            raise RuntimeError('Unexpected HTTP status')
        return json.loads(response.read(1024 * 1024) or b'null')
    finally:
        connection.close()


def rpc(method, **params):
    return post(HTTPConnection('rest', 3000, timeout=8), '/rpc/' + method, params,
                {'Authorization': 'Bearer ' + os.environ['SERVICE_KEY']})


def description(row):
    stamp = datetime.fromisoformat(row['created_at']).astimezone(timezone(timedelta(hours=5)))
    return '\n'.join([
        'Заявка на обратный звонок · Реклама59',
        f"Телефон: {row['phone']}", 'Имя: ' + (row['name'] or 'Не указано'),
        f"Позвонить: {SLOTS[row['slot']]} (Пермь)",
        'Комментарий: ' + (row['message'] or 'Нет'),
        f"Страница: {row['page']}", f"Получена: {stamp:%d.%m.%Y %H:%M} (Пермь)",
        f"Заявка: {row['id']}",
    ])


def connect_public(host, port, timeout):
    # Connect to the validated address itself, retaining the hostname for TLS/SNI.
    if port not in (465, 587):
        raise ValueError('Bad port')
    for _, _, _, _, addr in socket.getaddrinfo(host, port, type=socket.SOCK_STREAM):
        ip = ipaddress.ip_address(addr[0])
        if ip.is_global and not ip.is_multicast:
            try:
                return socket.create_connection((str(ip), port), timeout)
            except OSError:
                continue
    raise ConnectionError('No public SMTP endpoint')


class MailStartTLS(smtplib.SMTP):
    def _get_socket(self, host, port, timeout):
        return connect_public(host, port, timeout)


class MailTLS(smtplib.SMTP_SSL):
    def _get_socket(self, host, port, timeout):
        return self.context.wrap_socket(connect_public(host, port, timeout), server_hostname=host)


def mail(config, row=None):
    msg = EmailMessage()
    msg['From'] = config.get('SMTP_FROM') or config['SMTP_LOGIN']
    msg['To'] = RECIPIENT
    msg['Date'] = formatdate(localtime=False, usegmt=True)
    if row is None:
        msg['Subject'] = 'Реклама59 · Проверка почты'
        msg.set_content('Это тестовое письмо из админки Реклама59. Если вы его получили, почта настроена верно. Заявка на звонок не создавалась.')
    else:
        msg['Subject'] = 'Реклама59 · Обратный звонок · ' + row['phone']
        msg['Message-ID'] = f"<callback-{row['id']}@rpkreklama59.ru>"
        msg.set_content(description(row))
    host, port = config['SMTP_HOST'], int(config.get('SMTP_PORT') or '465')
    context = ssl.create_default_context()
    if port == 465:
        server = MailTLS(host, port, context=context, timeout=12)
    else:
        server = MailStartTLS(host, port, timeout=12)
    try:
        if port != 465:
            server.starttls(context=context)
        server.login(config['SMTP_LOGIN'], config['SMTP_PASSWORD'])
        if server.send_message(msg, to_addrs=[RECIPIENT]):
            raise RuntimeError('Recipient rejected')
    finally:
        server.close()


def send_test(config):
    try:
        mail(config)
        return 'sent'
    except smtplib.SMTPAuthenticationError:
        return 'auth'
    except (ssl.SSLError, smtplib.SMTPNotSupportedError):
        return 'tls'
    except (smtplib.SMTPRecipientsRefused, smtplib.SMTPSenderRefused, smtplib.SMTPDataError):
        return 'rejected'
    except TimeoutError:
        return 'timeout'
    except (OSError, smtplib.SMTPConnectError):
        return 'unreachable'
    except Exception:
        return 'failed'


def process(config):
    row = rpc('take_callback', channel_name='mail')
    if not row:
        return False
    delivered = False
    try:
        mail(config, row)
        delivered = True
    except Exception as exc:
        print('mail retry scheduled', type(exc).__name__)
    if not rpc('finish_callback', ticket=row['lease'], delivered=delivered):
        print('mail expired job')
    return True


def run():
    previous = None
    heartbeat = 0
    version = -1
    config = {}
    while True:
        work = False
        try:
            task = rpc('callback_smtp_worker', known_version=version)
            if not task['managed']:
                config = settings()
            elif task['version'] != version:
                config = task.get('config') or {}
            version = task['version']
            if task.get('test'):
                outcome = send_test(task['test'])
                rpc('callback_smtp_result', ticket=task['ticket'], result_code=outcome)
            ready = all(config.get(k) for k in ('SMTP_HOST', 'SMTP_LOGIN', 'SMTP_PASSWORD'))
            if ready != previous or time.monotonic() >= heartbeat:
                rpc('callback_mail_status', ready=ready)
                if previous != ready:
                    print('Callback mail:', 'configured' if ready else 'waiting for SMTP settings')
                previous = ready
                heartbeat = time.monotonic() + 60
            if ready:
                work = process(config)
        except Exception as exc:
            print('Callback service unavailable', type(exc).__name__)
        time.sleep(2 if work else 4)


if __name__ == '__main__':
    run()
