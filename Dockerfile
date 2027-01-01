# Verification image: Node 22 + Python 3, standard libraries only.
# Build (needs network for the base image / apk), then run fully offline:
#   docker build -t indie-gamedev-forum-8740 .
#   docker run --rm --network=none indie-gamedev-forum-8740
# The default command runs the full automated verification suite. To inspect
# the forum itself, override the command and publish a port:
#   docker run --rm -p 8000:8000 indie-gamedev-forum-8740 \
#     python3 -m http.server 8000 --directory 03_reference --bind 0.0.0.0
FROM node:22-alpine

RUN apk add --no-cache python3

WORKDIR /app
COPY . /app

CMD ["sh", "-c", "node verification/verify_forum.mjs && node verification/verify_forum.mjs --negative-controls && python3 verification/test_state_machines.py"]
