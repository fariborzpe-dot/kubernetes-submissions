#!/bin/sh
# Exercise 2.9: create a "Read <URL>" todo for a random Wikipedia article.
# Wikipedia answers 429 to requests without a clear User-Agent, so send one (-A).
# Special:Random answers with a redirect; the article URL is in the "location" header.
set -e
URL=$(curl -s -A 'dwk-course' -o /dev/null -D - https://en.wikipedia.org/wiki/Special:Random \
      | grep -i '^location:' | tr -d '\r' | awk '{print $2}')
if [ -z "$URL" ]; then echo "No article URL received"; exit 1; fi
# Wikipedia may answer with "//en.wikipedia.org/...": add https: in that case.
case "$URL" in //*) URL="https:$URL" ;; esac
echo "Random article: $URL"
# TODO_BACKEND_URL comes from the ConfigMap project-config.
curl -s -X POST -H 'Content-Type: application/json' \
     -d "{\"text\":\"Read $URL\"}" "$TODO_BACKEND_URL"
echo
