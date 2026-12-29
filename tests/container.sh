set -eu
image=${1:-jee-web}
if [ "$#" -eq 0 ]; then
  docker build -t "$image" .
else
  docker pull "$image"
fi
id=$(docker run -d -p 127.0.0.1::3000 "$image")
trap 'docker rm -f "$id"' EXIT
base="http://$(docker port "$id" 3000/tcp)"
curl -fsS --retry 10 --retry-all-errors "$base/health" | grep '"status":"ok"'
uid=$(docker exec "$id" id -u)
test "$uid" -gt 0
curl -fsS "$base/" | grep -o '<h1>JEE Practice</h1>'
echo "Verified home and health as UID $uid"
