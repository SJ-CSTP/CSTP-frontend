import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  assignmentApi,
  dashboardApi,
  notificationApi,
  placeApi,
  programApi,
  reportApi,
  sessionApi,
  teamApi,
} from '@/api/endpoints';
import { qk } from '@/api/queryKeys';
import type { ChecklistKey, Notification, Place, TrackType } from '@/api/types';
import { isJudging } from '@/lib/labels';
import { DEFAULT_PROGRAMS } from '@/lib/programs';

export const usePrograms = () =>
  useQuery({ queryKey: qk.programs, queryFn: programApi.list, placeholderData: DEFAULT_PROGRAMS, staleTime: Infinity });

export const useTeams = () => useQuery({ queryKey: qk.teams, queryFn: teamApi.list });
export const useTeam = (teamId: number) => useQuery({ queryKey: qk.team(teamId), queryFn: () => teamApi.get(teamId) });

export function useTeamMutations(teamId: number) {
  const qc = useQueryClient();
  const onSuccess = (team: Awaited<ReturnType<typeof teamApi.get>>) => {
    qc.setQueryData(qk.team(teamId), team);
    qc.invalidateQueries({ queryKey: qk.teams });
    qc.invalidateQueries({ queryKey: qk.dashboard(teamId) });
  };
  return {
    approve: useMutation({ mutationFn: (membershipId: number) => teamApi.approve(teamId, membershipId), onSuccess }),
    reject: useMutation({ mutationFn: (membershipId: number) => teamApi.reject(teamId, membershipId), onSuccess }),
    changeTrack: useMutation({ mutationFn: (track: TrackType) => teamApi.changeTrack(teamId, track), onSuccess }),
    regenerateInvite: useMutation({ mutationFn: () => teamApi.regenerateInvite(teamId), onSuccess }),
    setCenterNumber: useMutation({ mutationFn: (n: number | null) => teamApi.setCenterNumber(teamId, n), onSuccess }),
  };
}

export const useFavorites = () => useQuery({ queryKey: qk.favorites, queryFn: placeApi.favorites });
export function useFavoriteMutations() {
  const qc = useQueryClient();
  const onSuccess = () => qc.invalidateQueries({ queryKey: qk.favorites });
  return {
    add: useMutation({ mutationFn: (p: Place) => placeApi.addFavorite(p), onSuccess }),
    remove: useMutation({ mutationFn: (id: number) => placeApi.removeFavorite(id), onSuccess }),
  };
}

export const useSessions = (teamId: number) =>
  useQuery({ queryKey: qk.sessions(teamId), queryFn: () => sessionApi.list(teamId) });

/** 진행 중인 회차는 출석 현황을 보기 위해 5초마다 다시 읽는다. */
export const useSession = (sessionId: number) =>
  useQuery({
    queryKey: qk.session(sessionId),
    queryFn: () => sessionApi.get(sessionId),
    refetchInterval: (q) => (q.state.data?.status === 'IN_PROGRESS' ? 5000 : false),
  });

export function useInvalidateSession() {
  const qc = useQueryClient();
  return (teamId: number, sessionId?: number) => {
    qc.invalidateQueries({ queryKey: qk.sessions(teamId) });
    qc.invalidateQueries({ queryKey: qk.dashboard(teamId) });
    if (sessionId) {
      qc.invalidateQueries({ queryKey: qk.session(sessionId) });
      qc.invalidateQueries({ queryKey: qk.weekly(sessionId) });
    }
  };
}

/** 회차를 지우면 뒤 회차 번호와 과제의 회차 연결까지 바뀌므로 넓게 다시 읽는다. */
export function useAfterSessionRemoved() {
  const qc = useQueryClient();
  return (teamId: number, sessionId: number) => {
    qc.removeQueries({ queryKey: qk.session(sessionId) });
    qc.invalidateQueries({ queryKey: qk.team(teamId) });
    qc.invalidateQueries({ queryKey: ['sessions'] });
    qc.invalidateQueries({ queryKey: ['assignments'] });
  };
}

export const useWeeklyReport = (sessionId: number, enabled = true) =>
  useQuery({ queryKey: qk.weekly(sessionId), queryFn: () => reportApi.weekly(sessionId), enabled });

export const useDashboard = (teamId: number) =>
  useQuery({ queryKey: qk.dashboard(teamId), queryFn: () => dashboardApi.get(teamId) });

export function useChecklistToggle(teamId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ key, done }: { key: ChecklistKey; done: boolean }) => dashboardApi.toggleChecklist(teamId, key, done),
    onSuccess: (d) => qc.setQueryData(qk.dashboard(teamId), d),
  });
}

export const useResultReport = (teamId: number, enabled = true) =>
  useQuery({ queryKey: qk.result(teamId), queryFn: () => reportApi.result(teamId), enabled });

export const useAssignments = (teamId: number) =>
  useQuery({ queryKey: qk.assignments(teamId), queryFn: () => assignmentApi.list(teamId) });

export const useAssignment = (id: number) =>
  useQuery({ queryKey: qk.assignment(id), queryFn: () => assignmentApi.get(id) });

export const useSubmissions = (assignmentId: number, enabled = true) =>
  useQuery({
    queryKey: qk.submissions(assignmentId),
    queryFn: () => assignmentApi.submissions(assignmentId),
    enabled,
    refetchInterval: (q) => (q.state.data?.some((s) => isJudging(s.verdict)) ? 1500 : false),
  });

export const useMySubmissions = (assignmentId: number, enabled = true) =>
  useQuery({
    queryKey: qk.mySubmissions(assignmentId),
    queryFn: () => assignmentApi.mySubmissions(assignmentId),
    enabled,
    refetchInterval: (q) => (q.state.data?.some((s) => isJudging(s.verdict)) ? 1500 : false),
  });

export const useSubmission = (id: number) =>
  useQuery({
    queryKey: qk.submission(id),
    queryFn: () => assignmentApi.submission(id),
    refetchInterval: (q) => (isJudging(q.state.data?.verdict) ? 1500 : false),
  });

export function useRejudge(assignmentId: number, teamId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (submissionId: number) => assignmentApi.rejudge(submissionId),
    onSuccess: (s) => {
      qc.setQueryData(qk.submission(s.id), s);
      qc.invalidateQueries({ queryKey: qk.assignment(assignmentId) });
      qc.invalidateQueries({ queryKey: qk.assignments(teamId) });
    },
  });
}

export const useNotifications = (enabled = true) =>
  useQuery({ queryKey: qk.notifications, queryFn: notificationApi.list, enabled, refetchInterval: 60_000 });

/** 누르는 순간 읽음으로 보이게 하고 서버에 알린다. 실패하면 다음에 목록을 읽을 때 안 읽음으로 돌아온다. */
export function useReadNotification() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => notificationApi.read(id),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: qk.notifications });
      qc.setQueryData<Notification[]>(qk.notifications, (list) => list?.map((n) => (n.id === id ? { ...n, read: true } : n)));
    },
  });
}
