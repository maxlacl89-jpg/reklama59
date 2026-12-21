"""Run with python -m unittest discover -s local. No network or real mail."""
from unittest import TestCase
from unittest.mock import patch

import callbacks


class DeliveryTest(TestCase):
    row = dict(id='sample-59', name='Проверка', phone='+70000000059',
               slot='12-15', message='Строка 1\nBcc: other@example.test', page='/contacts',
               created_at='2026-12-18T07:25:00+00:00', lease='sample-ticket')
    config = dict(SMTP_HOST='mail.example.test', SMTP_LOGIN='test@example.test',
                  SMTP_PASSWORD='fake', SMTP_PORT='465')

    @patch('callbacks.rpc')
    @patch('callbacks.MailTLS')
    def test_delivery(self, smtp, rpc):
        rpc.side_effect = [self.row, True]
        smtp.return_value.send_message.return_value = {}
        self.assertTrue(callbacks.process(self.config))
        call = smtp.return_value.send_message.call_args
        msg = call.args[0]
        self.assertEqual(call.kwargs['to_addrs'], ['zakaz@rpkreklama59.ru'])
        self.assertNotIn('Bcc', msg)
        self.assertIn('12:00–15:00', msg.get_content())
        self.assertIn('18.12.2026 12:25', msg.get_content())
        self.assertIn('/contacts', msg.get_content())
        self.assertEqual(msg['Message-ID'], '<callback-sample-59@rpkreklama59.ru>')
        rpc.assert_called_with('finish_callback', ticket=self.row['lease'], delivered=True)

    @patch('callbacks.rpc')
    @patch('callbacks.MailStartTLS')
    def test_failure_is_retried_without_plaintext_login(self, smtp, rpc):
        rpc.side_effect = [self.row, True]
        smtp.return_value.starttls.side_effect = OSError()
        callbacks.process({**self.config, 'SMTP_PORT': '587'})
        smtp.return_value.login.assert_not_called()
        smtp.return_value.send_message.assert_not_called()
        rpc.assert_called_with('finish_callback', ticket=self.row['lease'], delivered=False)

    @patch('callbacks.rpc', return_value=None)
    @patch('callbacks.mail')
    def test_no_job(self, send, rpc):
        self.assertFalse(callbacks.process(self.config))
        rpc.assert_called_once_with('take_callback', channel_name='mail')
        send.assert_not_called()

    @patch('callbacks.MailStartTLS')
    def test_sends_separate_message(self, smtp):
        client = smtp.return_value
        client.send_message.return_value = {}
        self.assertEqual(callbacks.send_test({**self.config, 'SMTP_PORT': '587'}), 'sent')
        self.assertEqual([call[0] for call in client.method_calls], ['starttls', 'login', 'send_message', 'close'])
        call = client.send_message.call_args
        self.assertEqual(call.kwargs['to_addrs'], ['zakaz@rpkreklama59.ru'])
        msg = call.args[0]
        self.assertEqual(msg['Subject'], 'Реклама59 · Проверка почты')
        self.assertNotIn(self.row['phone'], msg.get_content())
        self.assertNotIn(self.config['SMTP_PASSWORD'], msg.get_content())

    @patch('callbacks.MailTLS')
    def test_error_codes_do_not_include_credentials(self, smtp):
        client = smtp.return_value
        client.login.side_effect = callbacks.smtplib.SMTPAuthenticationError(535, b'fake')
        self.assertEqual(callbacks.send_test(self.config), 'auth')
        client.send_message.assert_not_called()
        client.close.assert_called_once()
        for error, code in [(callbacks.ssl.SSLError(), 'tls'), (TimeoutError(), 'timeout'),
                            (ConnectionRefusedError(), 'unreachable')]:
            smtp.side_effect = error
            self.assertEqual(callbacks.send_test(self.config), code)

    @patch('callbacks.socket.create_connection')
    @patch('callbacks.socket.getaddrinfo')
    def test_no_internal_connections(self, resolve, connect):
        resolve.return_value = [(0, 0, 0, '', (host, 465)) for host in
                                ['127.0.0.1', '10.0.1.1', '169.254.169.254', '::1', '::ffff:192.168.1.1']]
        self.assertRaises(ConnectionError, callbacks.connect_public, 'example.test', 465, 12)
        self.assertRaises(ValueError, callbacks.connect_public, 'example.test', 25, 12)
        connect.assert_not_called()
