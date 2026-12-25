"""Refresh the employer's public RSS on schedule and on admin request."""
import json
import logging
import os
import re
import time
from html.parser import HTMLParser
from http.client import HTTPConnection, HTTPException
from pathlib import Path
from urllib.request import Request, urlopen
from xml.etree import ElementTree

EMPLOYER = '927627'
FEED_PATH = f'/search/vacancy/rss?employer_id={EMPLOYER}&per_page=100&order_by=publication_time'
POLL_SECONDS = 15 * 60
RETRY_SECONDS = 2 * 60
REQUEST_SECONDS = 5
FILES = (Path('/site/vacancies.json'), Path('/preview/vacancies.json'))
MAX_BYTES = 2_000_000


class Summary(HTMLParser):
    def __init__(self):
        super().__init__()
        self.lines = []
        self.line = []

    def handle_data(self, data):
        self.line.append(data)

    def handle_endtag(self, tag):
        if tag == 'p':
            self.lines.append(' '.join(''.join(self.line).split()))
            self.line = []


def parse_feed(raw):
    if len(raw) > MAX_BYTES or b'<!DOCTYPE' in raw.upper():
        raise ValueError('Unexpected XML')
    root = ElementTree.fromstring(raw)
    channel = root.find('channel')
    if (root.tag != 'rss' or channel is None or channel.findtext('title') != 'HeadHunter Vacancy'
            or channel.findtext('link', '').rstrip('/') not in ('https://perm.hh.ru', 'https://hh.ru')):
        raise ValueError('Unexpected feed')
    jobs = {}
    for entry in channel.findall('item'):
        match = re.fullmatch(r'https://(?:[a-z0-9-]+\.)?hh\.ru/vacancy/([0-9]{1,15})/?(?:\?.*)?',
                             entry.findtext('link', '').strip())
        title = ' '.join(entry.findtext('title', '').split())
        info = Summary()
        info.feed(entry.findtext('description', ''))
        parts = {k.strip(): v.strip() for k, sep, v in (line.partition(':') for line in info.lines) if sep}
        employer = re.sub(r'[^а-я0-9]', '', parts.get('Вакансия компании', '').lower())
        if not match or not title or len(title) > 400 or employer not in ('реклама59', 'ооореклама59'):
            raise ValueError('Unexpected vacancy or employer')
        salary = parts.get('Предполагаемый уровень месячного дохода', '')
        region = parts.get('Регион', '')
        summary = ' · '.join(v for v in (region, salary) if v) or 'Подробности вакансии на hh.ru'
        job_id = match[1]
        jobs[job_id] = {'id': job_id, 'title': title, 'text': summary[:500], 'archived': False}
    return jobs


def fetch_from(host):
    request = Request(f'https://{host}{FEED_PATH}', headers={
        'User-Agent': 'Reklama59Career/1.0 (https://rpkreklama59.ru)',
        'Accept': 'application/rss+xml, application/xml'})
    with urlopen(request, timeout=10) as response:
        if response.status != 200 or response.headers.get_content_type() not in (
                'application/rss+xml', 'application/xml', 'text/xml'):
            raise ValueError('Unexpected response')
        return parse_feed(response.read(MAX_BYTES + 1))


def fetch():
    try:
        return fetch_from('hh.ru')
    except (OSError, HTTPException, ValueError, ElementTree.ParseError) as error:
        logging.warning('hh.ru: %s. Trying perm.hh.ru', error)
        return fetch_from('perm.hh.ru')


def reconcile(previous, active, missing):
    # A full RSS page may have dropped older postings. Never infer closure at the limit.
    absent = set(previous) - set(active) if len(active) < 100 else set()
    jobs = dict(active)
    for job_id, item in previous.items():
        if job_id not in jobs:
            archived = item['archived'] or (job_id in absent and job_id in missing)
            jobs[job_id] = {**item, 'archived': archived}
    return jobs, absent


def changed_jobs(previous, updated):
    # Compare reconciled listings: the first missing RSS entry is still active.
    before = {key: job for key, job in previous.items() if not job['archived']}
    after = {key: job for key, job in updated.items() if not job['archived']}

    def difference(source, other):
        return [{'id': key, 'title': job['title']} for key, job in source.items() if key not in other]

    return {'added_jobs': difference(after, before), 'archived_jobs': difference(before, after)}


def load():
    for path in FILES:
        if not path.is_file():
            continue
        try:
            data = json.loads(path.read_text(encoding='utf-8'))
            if data['employer'] == EMPLOYER:
                return {item['id']: item for item in data['items']}
        except (ValueError, KeyError, TypeError, OSError):
            logging.warning('Cannot read previous feed %s', path)
    return {}


def write(jobs, path):
    payload = json.dumps({'employer': EMPLOYER, 'items': list(jobs.values())},
                         ensure_ascii=False, separators=(',', ':')).encode()
    if path.exists() and path.read_bytes() == payload:
        return
    temp = path.with_suffix('.tmp')
    temp.write_bytes(payload)
    os.replace(temp, path)


def sync_status(**result):
    # Keep the service credential on the internal Docker connection only.
    # HTTPConnection does not follow redirects or use a system proxy.
    connection = HTTPConnection('rest', 3000, timeout=4)
    try:
        connection.request('POST', '/rpc/hh_sync_worker', json.dumps(result), headers={
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + os.environ['SERVICE_KEY'],
        })
        response = connection.getresponse()
        if response.status != 200:
            raise RuntimeError(f'Sync state unavailable (HTTP {response.status})')
        return json.load(response)['pending']
    finally:
        connection.close()


def synchronize(jobs, missing):
    try:
        active = fetch()
        updated, absent = reconcile(jobs, active, missing)
        for path in FILES:
            write(updated, path)
        logging.info('Employer %s: %d active, %d archived', EMPLOYER, len(active),
                     sum(job['archived'] for job in updated.values()))
        return updated, absent, True
    except Exception:
        logging.exception('Cannot refresh vacancies')
        return jobs, set(), False


def main():
    logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s %(message)s')
    jobs, missing = load(), set()
    next_check = 0
    connected = True
    while True:
        request = None
        try:
            request = sync_status()
            connected = True
        except Exception:
            if connected:
                logging.exception('Cannot read refresh requests, continuing automatic checks')
            connected = False
        if request is not None or time.monotonic() >= next_check:
            previous = jobs
            jobs, missing, ok = synchronize(jobs, missing)
            changes = changed_jobs(previous, jobs) if ok else {}
            next_check = time.monotonic() + (POLL_SECONDS if ok else RETRY_SECONDS)
            try:
                sync_status(finished=request, succeeded=ok, **changes)
            except Exception:
                logging.exception('Cannot record sync result')
        time.sleep(REQUEST_SECONDS if connected else 15)


if __name__ == '__main__':
    main()
