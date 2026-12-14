"""Read only the contribution calendar visible to a signed-out visitor."""

import re
from datetime import date, timedelta
from html.parser import HTMLParser
from urllib.request import Request, urlopen


class Calendar(HTMLParser):
    def __init__(self):
        super().__init__()
        self.days = {}
        self.counts = {}
        self.key = None

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if "data-date" in values and "data-level" in values:
            self.days[values["id"]] = date.fromisoformat(values["data-date"])
        if tag == "tool-tip":
            self.key = values.get("for")

    def handle_data(self, text):
        if self.key:
            match = re.match(r"(No|[0-9,]+) contributions? on ", text.strip())
            if match:
                value = match[1]
                self.counts[self.key] = (
                    0 if value == "No" else int(value.replace(",", ""))
                )

    def handle_endtag(self, tag):
        if tag == "tool-tip":
            self.key = None


def read_public_year(login, today):
    if not re.fullmatch(r"[A-Za-z0-9-]+", login):
        raise ValueError("Invalid login")
    start = today.replace(month=1, day=1)
    url = f"https://github.com/users/{login}/contributions?from={start}&to={today}"
    request = Request(
        url, headers={"Accept-Language": "en", "User-Agent": "Shoreline-profile/1.0"}
    )
    with urlopen(request, timeout=30) as response:
        calendar = Calendar()
        calendar.feed(response.read().decode())
    counts = {
        day: calendar.counts[key]
        for key, day in calendar.days.items()
        if start <= day <= today and key in calendar.counts
    }
    # Fail closed if GitHub changes the calendar markup.
    if len(counts) != (today - start).days + 1:
        raise ValueError(f"Incomplete public calendar ({len(counts)} days)")
    return [counts[start + timedelta(days=i)] for i in range(len(counts))]
