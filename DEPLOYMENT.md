# 배포 안내

이 프로젝트는 Cloudflare Pages의 정적 사이트로 배포됩니다. Supabase 공개 키는 브라우저에 노출되어도 되는 키이며, 데이터 접근은 RLS 정책이 담당합니다. `service_role` 키는 절대 프로젝트나 Cloudflare 환경 변수에 넣지 마세요.

## Cloudflare Pages

1. GitHub의 `myungsunnny/MakeTeam` 저장소를 Cloudflare Pages에 연결합니다.
2. 프레임워크 프리셋은 `None`, 빌드 명령은 비워 두고 출력 디렉터리는 `.`로 설정합니다.
3. 배포 주소를 Supabase Dashboard의 **Authentication → URL Configuration**에 Site URL과 Redirect URL로 등록합니다.
4. `https://<배포주소>/index.html`에서 회원가입, 이메일 확인, 로그인, 학생 추가, 팀 배정을 확인합니다.

## Supabase 데이터 관리

- `classrooms`: 교사가 소유한 반
- `students`: 반별 학생 명단
- `team_sessions`: 생성한 팀 배정 기록

교사는 로그인한 자신의 데이터만 읽고 수정할 수 있습니다. 데이터 점검은 Supabase Dashboard의 Table Editor에서 할 수 있습니다.

## 체험 로그인

`Authentication → Providers → Anonymous`에서 **Enable Anonymous Sign-Ins**를 켜면 로그인 화면의 `체험으로 바로 시작하기`를 사용할 수 있습니다. 익명 체험 계정은 브라우저 데이터 삭제 또는 로그아웃 후 복구할 수 없으며, 체험 종료 후에는 이 설정을 다시 끄는 것이 좋습니다.
