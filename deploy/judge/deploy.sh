#!/usr/bin/env bash
# 채점 서버 배포. 워커와 샌드박스 이미지를 같은 태그로 받은 뒤 워커를 다시 띄운다.
#   sudo ./deploy.sh <이미지 태그>      # 예: v0.1.0. 되돌릴 때는 이전 태그를 준다
#
# 방화벽이 평소 이미지 받기(443)를 막고, 워커는 채점 중에 샌드박스 이미지를 받을 수 없다.
# 그래서 받는 동안만 443 을 열어 두 이미지를 미리 받고, 실패해도 반드시 다시 닫는다.
set -euo pipefail
TAG=${1:?사용법: sudo deploy.sh <이미지 태그>}
[ "$(id -u)" -eq 0 ] || { echo "방화벽을 바꾸므로 sudo 로 실행하세요." >&2; exit 1; }
cd "$(dirname "$0")"
set -a; . env/judge.env; set +a
export JUDGE_TAG=$TAG
COMPOSE=(docker compose --env-file env/judge.env -p tutoring-judge)

close_firewall() { ./firewall.sh >/dev/null; }
trap close_firewall EXIT
./firewall.sh --allow-pull >/dev/null
"${COMPOSE[@]}" pull judge-worker
docker pull "${JUDGE_SANDBOX_IMAGE}:${TAG}"
trap - EXIT
close_firewall

"${COMPOSE[@]}" up -d
sleep 10
if [ -z "$("${COMPOSE[@]}" ps --status running -q judge-worker)" ]; then
  echo "워커가 떠 있지 않습니다. 로그를 확인하고 이전 태그로 다시 배포하세요." >&2
  "${COMPOSE[@]}" logs --tail 50 judge-worker >&2
  exit 1
fi
echo "채점 서버 배포 완료: ${TAG}. env/judge.env 의 JUDGE_TAG 도 같은 값으로 바꿔 두세요."
