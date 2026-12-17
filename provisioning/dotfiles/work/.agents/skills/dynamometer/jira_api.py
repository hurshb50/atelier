#!/usr/bin/env python3
"""Jira calls the jira command-line interface can't make.

Usage:
  python3 jira_api.py comment KEY FILE          Post FILE as a comment. Tags work.
  python3 jira_api.py user QUERY                Find account IDs by name or email.
  python3 jira_api.py rank before TARGET KEYS   Rank issues before TARGET.
  python3 jira_api.py rank after TARGET KEYS    Rank issues after TARGET.

Comments use Jira wiki markup, not Markdown.
Tag someone with [~accountid:ID].
"""

import base64
import json
import os
import sys
import urllib.parse
import urllib.request

SITE = "https://theaiinstitute.atlassian.net"
LOGIN = "hpatel@theaiinstitute.com"


def call(method, path, payload=None):
    token = os.environ["JIRA_API_TOKEN"]
    authentication = base64.b64encode(f"{LOGIN}:{token}".encode()).decode()
    data = None if payload is None else json.dumps(payload).encode()
    request = urllib.request.Request(
        SITE + path,
        data=data,
        method=method,
        headers={
            "Authorization": f"Basic {authentication}",
            "Accept": "application/json",
            "Content-Type": "application/json",
        },
    )
    with urllib.request.urlopen(request) as response:
        body = response.read()
        return json.loads(body) if body else None


def comment(key, path):
    # API v2 reads wiki markup, so [~accountid:ID] becomes a real tag.
    # The jira command-line interface uses v3, where the same text stays plain.
    with open(path) as file:
        body = file.read()
    result = call("POST", f"/rest/api/2/issue/{key}/comment", {"body": body})
    print(f"{SITE}/browse/{key}?focusedCommentId={result['id']}")


def user(query):
    found = call("GET", "/rest/api/2/user/search?query=" + urllib.parse.quote(query))
    for person in found:
        print(person["accountId"], person["displayName"])
    if not found:
        # Search skips deactivated accounts, which can't be notified anyway.
        print("No active match. Check the ticket's --raw, or tell Hursh.")


def rank(direction, target, issues):
    if not issues:
        raise ValueError("Provide at least one issue to rank.")
    parameter = f"rank{direction.title()}Issue"
    ordered_issues = issues if direction == "before" else reversed(issues)
    for issue in ordered_issues:
        call("PUT", "/rest/agile/1.0/issue/rank", {
            "issues": [issue],
            parameter: target,
        })
    print(f"Ranked {', '.join(issues)} {direction} {target}.")


def main():
    arguments = sys.argv[1:]
    if len(arguments) == 3 and arguments[0] == "comment":
        comment(arguments[1], arguments[2])
    elif len(arguments) == 2 and arguments[0] == "user":
        user(arguments[1])
    elif len(arguments) >= 4 and arguments[0] == "rank" and arguments[1] in {"before", "after"}:
        rank(arguments[1], arguments[2], arguments[3:])
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main()
