import { Link } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { authApi } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/components/Toast';
import { GRADES } from '@/lib/labels';
import { Badge, Card, EmptyState, ErrorState, LinkButton, Loading, PageHeader } from '@/components/ui';
import { useTeams } from '@/hooks/queries';
import { PROGRAM_LABEL, TRACK_LABEL } from '@/lib/programs';

export function TeamListPage() {
  const { data, isPending, isError, error, refetch } = useTeams();
  return (
    <>
      <PageHeader title="내 튜터링 팀" subtitle="한 학생이 팀마다 튜터 또는 튜티로 참여할 수 있습니다." />
      <div className="mb-5 grid grid-cols-2 gap-2">
        <LinkButton to="/teams/new">팀 개설 (튜터)</LinkButton>
        <LinkButton to="/join" variant="secondary">
          초대코드로 참여
        </LinkButton>
      </div>
      {isPending && <Loading />}
      {isError && <ErrorState error={error} onRetry={() => refetch()} />}
      {data && data.length === 0 && <EmptyState title="아직 참여한 팀이 없습니다" description="튜터라면 팀을 개설하고, 튜티라면 튜터에게 받은 초대코드를 입력하세요." />}
      <ul className="space-y-3">
        {data?.map((team) => (
          <li key={team.id}>
            <Link to={`/teams/${team.id}`} className="block rounded-3xl bg-gray-50 p-5 transition hover:bg-brand-50">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate font-bold">{team.name}</p>
                <div className="flex shrink-0 gap-1">
                  {team.myStatus === 'PENDING' && <Badge tone="yellow">승인 대기</Badge>}
                  <Badge tone={team.myRole === 'TUTOR' ? 'brand' : 'blue'}>{team.myRole === 'TUTOR' ? '튜터' : '튜티'}</Badge>
                </div>
              </div>
              <p className="mt-1 text-sm text-gray-500">
                {team.subject} / {PROGRAM_LABEL[team.program]} / {TRACK_LABEL[team.track]}
              </p>
            </Link>
          </li>
        ))}
      </ul>
      <MyInfoCard />
    </>
  );
}

/** 학년은 해마다 바뀌고 보고서에 들어가므로 여기서 고친다. */
function MyInfoCard() {
  const { user, updateUser } = useAuth();
  const toast = useToast();
  const save = useMutation({
    mutationFn: (grade: number | null) => authApi.updateMe({ grade }),
    onSuccess: (me) => {
      updateUser(me);
      toast.show('학년을 저장했습니다.', 'success');
    },
    onError: (e) => toast.show(errorMessage(e), 'error'),
  });
  if (!user) return null;
  const grade = save.isPending ? save.variables : (user.grade ?? null);
  return (
    <Card title="내 정보" className="mt-5">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 text-sm">
          <p className="font-semibold">{user.name}</p>
          <p className="text-gray-500">
            {user.studentId} / {user.department}
          </p>
        </div>
        <label className="flex shrink-0 items-center gap-2 text-sm text-gray-700">
          학년
          <select
            className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm"
            value={grade ?? ''}
            disabled={save.isPending}
            onChange={(e) => save.mutate(e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">미입력</option>
            {GRADES.map((g) => (
              <option key={g} value={g}>
                {g}학년
              </option>
            ))}
          </select>
        </label>
      </div>
    </Card>
  );
}
