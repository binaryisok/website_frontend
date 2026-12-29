set -eu
docker build -t jee-web .
id=$(docker run -d -p 127.0.0.1::3000 jee-web)
trap 'docker rm -f "$id"' EXIT
curl -fsS --retry 10 --retry-all-errors "http://$(docker port "$id" 3000/tcp)/health" | grep '"status":"ok"'
