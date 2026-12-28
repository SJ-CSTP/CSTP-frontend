# API 계약 (프론트엔드 기준 초안)

프론트엔드가 호출하는 REST API 목록이다. 타입 정의는 `frontend/src/api/types.ts`, 호출 코드는 `frontend/src/api/endpoints.ts` 가 기준이며, 목 서버(`frontend/src/mocks/handlers.ts`)가 같은 동작을 흉내 낸다. 백엔드 구현과 다르면 이 문서와 타입을 함께 고친다.

- 기본 경로: `/api`
- 인증: `Authorization: Bearer <JWT>`
- 오류 응답: `{ "status": 400, "code": "INVALID_ATTENDANCE_CODE", "message": "사용자에게 보여줄 문장" }`
- 입력 형식 오류의 공통 코드는 400 `VALIDATION_FAILED`, 시도 횟수 제한은 429 `TOO_MANY_ATTEMPTS`(로그인, 포털 인증, 출석 코드, 코드 제출)
- 업로드는 파일 하나 20MB, 요청 전체 25MB 까지. 넘으면 413 `FILE_TOO_LARGE`
- 시각은 모두 ISO-8601(UTC) 문자열
- 증빙사진(`imageUrl`)과 제출 파일(`url`)은 오브젝트 스토리지의 유효 시간이 있는 presigned URL 이다. 만료되면 프론트엔드가 해당 API 를 다시 불러 새 URL 을 받는다. 업로드는 워터마크 합성을 위해 지금처럼 API 서버를 거친다.

## 인증

| 메서드 | 경로 | 설명 |
| --- | --- | --- |
| POST | /auth/portal-verify | 포털 학번, 비밀번호로 재학생 1회 확인. 비밀번호는 저장하지 않음. `verificationToken`, 이름, 학번, 학과, `grade`(모르면 null) 반환 |
| POST | /auth/signup | `verificationToken` + 서비스 아이디, 비밀번호로 가입, 토큰 반환. 선택 `grade`(1~6, 없으면 포털 값) |
| POST | /auth/login | 서비스 계정 로그인, `{ accessToken, refreshToken, user }` |
| POST | /auth/refresh | `{ refreshToken }` 으로 액세스 토큰 재발급, `{ accessToken, refreshToken? }`. 실패하면 401 |
| GET | /users/me | 내 정보(`grade` 포함) |
| PATCH | /users/me | `{ grade: number \| null }` 학년 수정 |
| GET | /programs | 프로그램별 이수 기준과 체크리스트(설정 데이터) |

## 팀

| 메서드 | 경로 | 권한 | 설명 |
| --- | --- | --- | --- |
| GET | /teams | 로그인 | 내가 속한 팀(승인 대기 포함), 팀마다 `myRole`, `myStatus` |
| POST | /teams | 로그인 | 팀 개설, 개설자는 튜터. 선택 `centerTeamNumber`(센터 선발 결과 순번) |
| PATCH | /teams/{id}/center-number | 튜터 | `{ centerTeamNumber: number \| null }` 센터 팀 번호 저장 |
| POST | /teams/join | 로그인 | `{ inviteCode }` 로 참여 요청(PENDING) |
| GET | /teams/{teamId} | 멤버 | 팀 상세. `inviteCode` 와 대기 멤버는 튜터에게만 |
| POST | /teams/{teamId}/members/{membershipId}/approve, /reject | 튜터 | 참여 승인, 거절. 처음 승인한 시각이 `members[].approvedAt`(승인된 적이 없으면 null) |
| PATCH | /teams/{teamId}/track | 튜터 | 목표 구간 변경, 이력 기록 |
| POST | /teams/{teamId}/invite-code | 튜터 | 초대코드 재발급 |

## 장소 즐겨찾기

| GET | /places/favorites | | POST | /places/favorites | | DELETE | /places/favorites/{id} |
| --- | --- | --- | --- | --- | --- | --- | --- |

## 회차

| 메서드 | 경로 | 권한 | 설명 |
| --- | --- | --- | --- |
| GET | /teams/{teamId}/sessions | 멤버 | 회차 목록(최신순) |
| POST | /teams/{teamId}/sessions | 튜터 | `{ mode, place, onlineTool? }` 로 시작. `onlineTool` 은 온라인일 때만 저장(50자). 진행 중 회차가 있으면 409 |
| GET | /sessions/{id} | 멤버 | 상세. `attendanceCode` 는 튜터에게, 진행 중일 때만 |
| POST | /sessions/{id}/end | 튜터 | 종료, `durationMinutes` 서버 계산 |
| PATCH | /sessions/{id}/place | 튜터 | `{ mode, place, onlineTool? }` 진행 중, 종료 후 장소 수정. 온라인에서 대면으로 바꿀 때 화면 캡처 증빙이 남아 있으면 400 `SCREEN_ONLY_ONLINE` |
| PATCH | /sessions/{id}/end-time | 튜터 | `{ endedAt }` 종료 시각 앞당기기. 시작보다 뒤, 지금 종료 시각보다 앞이 아니면 400 `INVALID_END_TIME`, 진행 중이면 409 `SESSION_NOT_ENDED` |
| DELETE | /sessions/{id} | 튜터 | 삭제하고 뒤 회차 번호를 당김. 연결된 과제는 남음. 뒤 회차에 제출한 보고서가 있으면 409 `LATER_REPORT_SUBMITTED` |
| PUT, DELETE | /sessions/{id}/attendances/{userId} | 튜터 | 출석 처리, 취소. 끝난 회차에 나중에 승인된 튜티도 넣을 수 있다. 승인된 튜티가 아니면 400 `NOT_TUTEE`(PUT) |
| POST | /sessions/{id}/attendance | 튜티 | `{ code }` 출석, 진행 중일 때만 유효 |
| POST | /sessions/{id}/evidences | 튜터 | multipart `kind`(GROUP, CONTENT), `source`(CAMERA, SCREEN), `image`. 서버 시각과 팀명 워터마크 합성(회차를 지우면 번호가 당겨지므로 회차 번호는 새기지 않음). 같은 kind 는 교체 |
| DELETE | /sessions/{id}/evidences/{evidenceId} | 튜터 | 삭제 |

회차의 참여 대상은 그 회차가 끝나기 전에 승인된 튜티(`TeamMember.approvedAt < Session.endedAt`)와 그 회차에 출석 기록이 있는 튜티다. 진행 중인 회차는 지금 승인된 튜티가 모두 대상이다. 참여 인원, 필요 인원, 결석(주간보고서의 `absentees`, 결과보고서의 `absences`), 활동평가 대상, 대시보드의 인정 회차가 모두 이 집합을 쓴다. 승인만 늦은 튜티는 튜터가 끝난 회차에 출석을 넣으면 대상이 되고, 취소하면 다시 빠진다. 화면과 목 서버의 계산은 `lib/compliance.ts` 의 `countedTutees` 한 곳에 있다.

주간보고서를 제출한 회차는 장소, 종료 시각, 출석, 증빙, 보고서를 바꾸거나 회차를 지울 수 없다(409 `REPORT_SUBMITTED`).

## 보고서

| 메서드 | 경로 | 권한 | 설명 |
| --- | --- | --- | --- |
| GET | /sessions/{id}/weekly-report | 멤버 | 자동 항목(팀 번호, 팀명, 작성자, 일시, 장소, 작성자를 포함한 참석자 `attendees`, 같은 순서로 이름과 학과를 담은 `participants: [{ name, department }]`(튜터 먼저), 결석자, 증빙) + 튜터 입력 항목. 신입생SW역량은 `tuteeEvaluations[]`(이 회차 과제의 점수, 코멘트, 자동채점 통과 수 `sources` 와 활동평가 문장 `text`). 튜티별 활동평가는 튜터와 본인만 보므로 튜티에게는 자기 것만 담는다 |
| PUT | /sessions/{id}/weekly-report | 튜터 | 학습 방식, 교재, 주제, 내용, 주요 성과와 프로그램별 칸(재학생학습역량 `suggestions`, 신입생SW역량 `nextPlan`, `tutorEvaluation`), 튜터가 고친 활동평가만 `tuteeEvaluations: [{ userId, text }]` 로 저장. 보내지 않은 튜티는 그대로 두고, 자동 초안과 같거나 빈 문장은 초안으로 되돌림. 자동 초안은 1000자에서 자름. `nextPlan`, `tutorEvaluation` 이 요청에 없으면 저장된 값을 그대로 둠 |
| POST | /sessions/{id}/weekly-report/submit | 튜터 | 완료 처리. 단체사진, 학습 내용 사진이 없으면 400 `EVIDENCE_REQUIRED`. 활동평가 문장은 이 시점 그대로 저장 |
| POST | /sessions/{id}/weekly-report/reopen | 튜터 | 제출한 보고서를 `DRAFT` 로 다시 엶. 제출 전이면 409 `REPORT_NOT_SUBMITTED` |
| GET | /sessions/{id}/weekly-report/docx | 재학생학습역량은 멤버, 신입생SW역량은 튜터 | 센터 양식 파일. 신입생SW역량 파일에는 모두의 활동평가가 들어가므로 튜티는 403 `FORBIDDEN`. 파일명은 `Content-Disposition`, 규칙과 칸 매핑은 [report-form-mapping.md](report-form-mapping.md) |
| GET | /teams/{teamId}/result-report | 튜터 | 차시별 표(`learningMethod` 는 양식의 운영 방법), 기간, 총 차시와 시간, 튜티별 결석, 과제 통계 |
| GET | /teams/{teamId}/result-report/docx | 튜터 | 결과보고서 양식 파일(서명, 자기평가 칸은 비움) |
| GET | /teams/{teamId}/essay/docx | 튜티 본인 | 튜티 소감문 양식 파일. 신입생SW역량 팀이 아니면 400 `ESSAY_NOT_SUPPORTED`, 튜터면 400 `NOT_TUTEE` |
| GET | /teams/{teamId}/dashboard | 멤버 | 구간 기준 대비 진행률, 체크리스트, 알림 |
| PUT | /teams/{teamId}/checklist/{key} | 튜터 | `{ done }` |

## 과제

| 메서드 | 경로 | 권한 | 설명 |
| --- | --- | --- | --- |
| GET | /teams/{teamId}/assignments | 멤버 | 튜터에게는 `submissionCount`, 튜티에게는 `mySubmission` |
| POST | /teams/{teamId}/assignments | 튜터 | MANUAL 또는 CODE(테스트케이스 1~20개, 입력과 기대 출력 각각 64KB, 과제 합계 1MB, `timeLimitMs` 100~10000, `memoryLimitMb` 16~512). 벗어나면 400 `VALIDATION_FAILED` |
| GET | /assignments/{id} | 멤버 | 튜티에게는 숨김 테스트케이스 제외 |
| POST | /assignments/{id}/submissions | 튜티 | multipart `files`(이미지, PDF) |
| POST | /assignments/{id}/submissions/code | 튜티 | `{ language: "C", code }` → 202, `verdict: PENDING`. 한 사람이 1분에 10번까지, 넘으면 429 `TOO_MANY_ATTEMPTS` |
| GET | /assignments/{id}/submissions/me | 튜티 | 내 제출 기록(최신순) |
| GET | /assignments/{id}/submissions | 튜터 | 튜티별 최신 제출 |
| GET | /submissions/{id} | 튜터, 본인 | 상세. 숨김 케이스는 입출력 없이 결과만. 옛 제출은 케이스별 입출력이 없을 수 있음(null 또는 생략) |
| POST | /submissions/{id}/rejudge | 튜터, 본인 | `SYSTEM_ERROR` 인 제출만 다시 채점 → 202, `submittedAt` 과 `late` 는 그대로. 아니면 409 `NOT_REJUDGEABLE` |
| PUT | /submissions/{id}/grade | 튜터 | `{ score, comment }`. `comment` 는 1000자까지, 넘으면 400 `VALIDATION_FAILED` |

채점 상태 `verdict`: PENDING → JUDGING → ACCEPTED | WRONG_ANSWER | COMPILE_ERROR | RUNTIME_ERROR | TIME_LIMIT_EXCEEDED | MEMORY_LIMIT_EXCEEDED | OUTPUT_LIMIT_EXCEEDED | SYSTEM_ERROR. 프론트엔드는 PENDING, JUDGING 동안 1.5초마다 다시 조회한다.

`SYSTEM_ERROR` 는 채점 환경 문제라 `score` 가 null 이고, 제출 현황, 보고서, 통계의 "최신 제출"에서 건너뛴다(그것뿐이면 보여준다).

## 알림

| GET | /notifications | | POST | /notifications/{id}/read |
| --- | --- | --- | --- | --- |
