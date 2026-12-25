import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from xml.etree import ElementTree

import vacancies as hh


def rss(*ids):
    channel = '<title>HeadHunter Vacancy</title><link>https://perm.hh.ru</link>'
    for number in ids:
        channel += f'''<item><title>Дизайнер &amp; иллюстратор</title>
          <link>https://perm.hh.ru/vacancy/{number}</link>
          <description><![CDATA[<p>Вакансия компании: ООО «Реклама59»</p>
          <p>Регион: Пермь</p><p>Предполагаемый уровень месячного дохода: от 60 000 ₽</p>]]></description>
          </item>'''
    return ('<rss><channel>' + channel + '</channel></rss>').encode()


class VacanciesTest(unittest.TestCase):
    def test_fallback_is_one_check(self):
        active = hh.parse_feed(rss(12))
        for error in (TimeoutError(), ValueError(), ElementTree.ParseError()):
            with patch.object(hh, 'fetch_from', side_effect=[error, active]) as fetch, self.assertLogs(level='WARNING'):
                self.assertEqual(hh.fetch(), active)
                self.assertEqual([call.args[0] for call in fetch.call_args_list], ['hh.ru', 'perm.hh.ru'])

    def test_both_hosts_down_preserves_list(self):
        previous = hh.parse_feed(rss(12))
        with patch.object(hh, 'fetch_from', side_effect=TimeoutError()), self.assertLogs(level='ERROR'):
            self.assertEqual(hh.synchronize(previous, {'12'}), (previous, set(), False))

    def test_parse_public_feed(self):
        item = hh.parse_feed(rss(12, 12))['12']
        self.assertEqual(item['title'], 'Дизайнер & иллюстратор')
        self.assertEqual(item['text'], 'Пермь · от 60 000 ₽')
        self.assertFalse(item['archived'])
        self.assertEqual(hh.parse_feed(rss()), {})

    def test_foreign_malformed_or_partial_feed_cannot_clear_list(self):
        for raw in [b'<html/>', b'<rss><channel/></rss>', rss(12)[:-7],
                    rss(12).replace(b'perm.hh.ru/vacancy', b'other.org/vacancy'),
                    rss(12).replace(b'59', b'60'), rss('invalid')]:
            with self.assertRaises((ValueError, ElementTree.ParseError)):
                hh.parse_feed(raw)

    def test_two_valid_polls_to_archive_and_one_to_restore(self):
        jobs, missing = hh.reconcile({}, hh.parse_feed(rss(12)), set())
        jobs, missing = hh.reconcile(jobs, hh.parse_feed(rss(13)), missing)
        self.assertFalse(jobs['12']['archived'])
        self.assertFalse(jobs['13']['archived'])
        jobs, missing = hh.reconcile(jobs, hh.parse_feed(rss(13)), missing)
        self.assertTrue(jobs['12']['archived'])
        jobs, missing = hh.reconcile(jobs, hh.parse_feed(rss(12, 13)), missing)
        self.assertFalse(jobs['12']['archived'])
        self.assertEqual(len(jobs), 2)
        jobs, missing = hh.reconcile(jobs, {}, missing)
        jobs, missing = hh.reconcile(jobs, {}, missing)
        self.assertTrue(all(item['archived'] for item in jobs.values()))

    def test_changed_jobs_include_titles_and_ids_only_for_real_transitions(self):
        def listing(number):
            return {'id': str(number), 'title': 'Дизайнер & иллюстратор'}

        no_changes = {'added_jobs': [], 'archived_jobs': []}
        initial = hh.parse_feed(rss(12, 13))
        self.assertEqual(hh.changed_jobs({}, initial),
                         {'added_jobs': [listing(12), listing(13)], 'archived_jobs': []})
        first, missing = hh.reconcile(initial, hh.parse_feed(rss(13)), set())
        self.assertEqual(hh.changed_jobs(initial, first), no_changes)
        second, missing = hh.reconcile(first, hh.parse_feed(rss(13, 14, 15)), missing)
        self.assertEqual(hh.changed_jobs(first, second),
                         {'added_jobs': [listing(14), listing(15)], 'archived_jobs': [listing(12)]})
        active = hh.parse_feed(rss(15, 14, 13))
        active['13']['title'] = 'Новое название'
        third, missing = hh.reconcile(second, active, missing)
        self.assertEqual(hh.changed_jobs(second, third), no_changes)
        reopened, _ = hh.reconcile(third, hh.parse_feed(rss(12, 13, 14, 15)), missing)
        reopened['12']['title'] = 'Графический дизайнер'
        self.assertEqual(hh.changed_jobs(third, reopened),
                         {'added_jobs': [{'id': '12', 'title': 'Графический дизайнер'}], 'archived_jobs': []})

    def test_full_feed_does_not_close_older_vacancy(self):
        old = hh.parse_feed(rss(120))
        full = hh.parse_feed(rss(*range(100)))
        jobs, missing = hh.reconcile(old, full, {'120'})
        self.assertFalse(jobs['120']['archived'])
        self.assertFalse(missing)

    def test_success_includes_unchanged_feed_and_both_destinations(self):
        jobs = hh.parse_feed(rss(12))
        with patch.object(hh, 'fetch', return_value=jobs), patch.object(hh, 'write') as write:
            self.assertEqual(hh.synchronize(jobs, set()), (jobs, set(), True))
            self.assertEqual([call.args[1] for call in write.call_args_list], list(hh.FILES))

    def test_failed_pull_or_write_does_not_confirm_archival_or_success(self):
        jobs = hh.parse_feed(rss(12))
        with self.assertLogs(level='ERROR'), patch.object(hh, 'fetch') as fetch, patch.object(hh, 'write') as write:
            fetch.side_effect = TimeoutError
            self.assertEqual(hh.synchronize(jobs, {'12'}), (jobs, set(), False))
            write.assert_not_called()
            fetch.side_effect = None
            fetch.return_value = {}
            write.side_effect = OSError
            self.assertEqual(hh.synchronize(jobs, {'12'}), (jobs, set(), False))

    def test_request_runs_between_scheduled_checks(self):
        with patch.object(hh, 'load', return_value={}), patch.object(hh, 'synchronize', return_value=({}, set(), True)) as sync, \
                patch.object(hh, 'sync_status', side_effect=[None, None, None, 42, None]) as status, \
                patch.object(hh.time, 'sleep', side_effect=[None, None, StopIteration]):
            with self.assertRaises(StopIteration):
                hh.main()
            self.assertEqual(sync.call_count, 2)
            status.assert_called_with(finished=42, succeeded=True, added_jobs=[], archived_jobs=[])

    def test_failed_attempt_does_not_report_zero_changes(self):
        with patch.object(hh, 'load', return_value={}), patch.object(hh, 'synchronize', return_value=({}, set(), False)), \
                patch.object(hh, 'sync_status', return_value=43) as status, \
                patch.object(hh.time, 'sleep', side_effect=StopIteration):
            with self.assertRaises(StopIteration):
                hh.main()
            status.assert_called_with(finished=43, succeeded=False)

    def test_stored_data_survives_restart(self):
        with tempfile.TemporaryDirectory() as directory:
            dest = Path(directory) / 'vacancies.json'
            jobs = hh.parse_feed(rss(12))
            hh.write(jobs, dest)
            stamp = dest.stat().st_mtime_ns
            hh.write(jobs, dest)
            self.assertEqual(stamp, dest.stat().st_mtime_ns)
            with patch.object(hh, 'FILES', (dest,)):
                self.assertEqual(hh.load(), jobs)


if __name__ == '__main__':
    unittest.main()
