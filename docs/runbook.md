# Operating the JEE frontend

## Release

Run `npm test` and `sh tests/container.sh` before committing. Push main and confirm CI passed for the exact commit before pushing a new version tag such as `v1.0.0`. Add a matching second-level heading in CHANGELOG.md with the tag as its first word. The Release workflow builds for Linux amd64, pushes the tag to GHCR, pulls the digest and tests it before publishing GitHub release notes. Never reuse a tag.

## Runtime configuration

Pass these variables at startup. No credentials belong in the image.

| Variable                          | Meaning                                                                                                                                                                                                                           |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| STUDY_API_URL                     | Server-side website_backend origin, default `http://127.0.0.1:3001`. Omit paths including `/v1`. Loopback inside Docker points to the frontend itself. Use a reachable service name on a shared network or a public HTTPS origin. |
| STUDY_SERVER_SOCKET_ORIGIN        | Server-reachable tutor origin, defaults to STUDY_API_URL. Only set this for a separate socket gateway. HTTPS becomes `wss://` with path `/v1/tutor`.                                                                              |
| HOSTNAME, PORT                    | Container listener, defaults to `0.0.0.0` and `3000`. Adjust the mapping if PORT changes.                                                                                                                                         |
| NODE_ENV, NEXT_TELEMETRY_DISABLED | Image defaults to `production` and `1`.                                                                                                                                                                                           |

Use a backend compatible with the tag's contracts/revision. Configure the model service on the backend. Terminate TLS at the proxy, forward the original host and protocol to Next, and enable WebSocket upgrades on the public backend.

## Deploy and check

Copy the digest from the GitHub release. If GHCR requires access, use `docker login ghcr.io` with a token with package read permission. Replace the example origin and digest. Keep the environment file outside the repository.

```sh
cat > frontend.env <<'ENV'
STUDY_API_URL=https://api.example.org
STUDY_SERVER_SOCKET_ORIGIN=https://api.example.org
ENV
image=ghcr.io/binaryisok/website_frontend@sha256:REPLACE_WITH_DIGEST
docker pull "$image"
docker run -d --name frontend --restart unless-stopped --env-file frontend.env \
  -p 127.0.0.1:3000:3000 "$image"
curl -fsS http://127.0.0.1:3000/health
curl -fsS http://127.0.0.1:3000/ | grep -o 'JEE Practice'
```

Expect `{"status":"ok"}` once ready. This checks only the process. Sign in at `/auth` and send a tutor message over HTTPS to verify the backend and socket. Inspect `docker logs frontend` on failure.

## Roll back

Before upgrading, record `docker inspect --format '{{.Config.Image}}' frontend` and save the matching environment file. Pull the replacement before stopping the running container. To revert, use the previous known-good digest and restore its environment file. Check backend compatibility first.

```sh
docker pull "$image" && docker stop frontend && docker rm frontend
```

Repeat the deployment's docker run and checks with that previous image. For the first release, retain the previous deployment and route traffic back to it if needed. The frontend has no database migrations. Guest history stays in the browser.
