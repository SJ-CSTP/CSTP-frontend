import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { sessionApi } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import type { EvidenceKind, Place, Session, SessionMode, Team } from '@/api/types';
import { Badge, Button, Card, ConfirmBox, ErrorState, Field, LinkButton, Loading, PageHeader, Segmented } from '@/components/ui';
import { OnlineToolInput, PlaceInput } from '@/components/PlaceInput';
import { useToast } from '@/components/Toast';
import { useAfterSessionRemoved, useInvalidateSession, useSession } from '@/hooks/queries';
import { useNumberParam, useTeamContext } from '@/hooks/useTeamContext';
import { useNow } from '@/hooks/useNow';
import { alignEndTime, elapsedMinutes, formatDate, formatDateTime, formatMinutes, formatTime, isoToLocalInput, sessionPlace } from '@/lib/format';
import { findTrack } from '@/lib/programs';
import { countedTutees, minTuteeAttendance } from '@/lib/compliance';
import { useAuth } from '@/features/auth/AuthContext';
import { EVIDENCE_LABEL } from '@/lib/labels';
import { SignedImage } from '@/components/SignedImage';

export function SessionDetailPage() {
  const { team, isTutor } = useTeamContext();
  const sessionId = useNumberParam('sessionId');
  const q = useSession(sessionId);
  if (q.isPending || !team) return <Loading />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const s = q.data;
  const live = s.status === 'IN_PROGRESS';
  const locked = s.weeklyReportStatus === 'SUBMITTED';

  return (
    <>
      <PageHeader
        title={`${s.number}회차`}
        subtitle={live ? `${formatDate(s.startedAt)} ${formatTime(s.startedAt)} 시작` : undefined}
        back={`/teams/${team.id}/sessions`}
        action={live ? <Badge tone="brand">진행 중</Badge> : <Badge>종료</Badge>}
      />
      <div className="space-y-4">
        {live && isTutor && <TutorLivePanel session={s} team={team} />}
        {live && !isTutor && <TuteeAttendPanel session={s} />}
        {!live && <EndedSummary session={s} team={team} showPlace={!isTutor || locked} />}
        {isTutor && locked && <LockedNotice session={s} />}
        {isTutor && <PlaceCard session={s} />}
        {isTutor && <EvidenceCard session={s} />}
        <AttendanceCard session={s} team={team} editable={isTutor && !locked} />
        {!live && <ReportLinks session={s} team={team} isTutor={isTutor} />}
        {isTutor && !locked && <FixSessionCard session={s} team={team} />}
      </div>
    </>
  );
}

function TutorLivePanel({ session: s, team }: { session: Session; team: Team }) {
  const now = useNow(15_000);
  const invalidate = useInvalidateSession();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const minutes = elapsedMinutes(s.startedAt, now);
  const min = findTrack(team.program, team.track).minMinutesPerSession;
  const end = useMutation({
    mutationFn: () => sessionApi.end(s.id),
    onSuccess: (ended) => {
      invalidate(team.id, s.id);
      if ((ended.durationMinutes ?? 0) < min) {
        toast.show(`활동 시간이 ${ended.durationMinutes}분으로 ${min}분에 못 미쳐 이수 횟수에 포함되지 않습니다.`, 'error');
      } else {
        toast.show('회차를 종료했습니다. 주간보고서 초안이 만들어졌습니다.', 'success');
      }
    },
    onError: (e) => toast.show(errorMessage(e), 'error'),
  });

  return (
    <Card>
      <p className="text-center text-sm text-gray-500">출석 코드</p>
      <p className="my-2 text-center font-mono text-5xl font-bold tracking-[0.3em]" data-testid="attendance-code">
        {s.attendanceCode}
      </p>
      <p className="text-center text-sm text-gray-500">회차가 진행 중일 때만 유효합니다.</p>
      <div className="mt-4 flex items-center justify-between rounded-2xl bg-white p-3">
        <span className="text-sm text-gray-600">경과 시간</span>
        <span className={minutes < min ? 'font-bold text-gray-900' : 'font-bold text-green-700'}>
          {formatMinutes(minutes)} {minutes < min && <span className="text-xs font-normal text-gray-500">(기준 {min}분)</span>}
        </span>
      </div>
      {!confirming ? (
        <Button variant="danger" block size="lg" className="mt-4" onClick={() => setConfirming(true)}>
          회차 종료
        </Button>
      ) : (
        <ConfirmBox
          className="mt-4"
          confirmLabel="종료"
          cancelLabel="계속 진행"
          loading={end.isPending}
          onConfirm={() => end.mutate()}
          onCancel={() => setConfirming(false)}
        >
          {minutes < min ? `아직 ${min - minutes}분이 남았습니다. 지금 종료하면 이수 횟수에 포함되지 않습니다. ` : ''}
          회차를 종료할까요?
        </ConfirmBox>
      )}
    </Card>
  );
}

function TuteeAttendPanel({ session: s }: { session: Session }) {
  const { user } = useAuth();
  const invalidate = useInvalidateSession();
  const [code, setCode] = useState('');
  const attended = s.attendances.some((a) => a.userId === user?.id);
  const attend = useMutation({
    mutationFn: () => sessionApi.attend(s.id, code.trim()),
    onSuccess: () => invalidate(s.teamId, s.id),
  });
  if (attended) {
    return (
      <Card className="text-center">
        <p className="text-lg font-bold text-green-700">출석 완료</p>
        <p className="text-sm text-gray-500">{formatTime(s.attendances.find((a) => a.userId === user?.id)?.attendedAt)}</p>
      </Card>
    );
  }
  return (
    <Card title="출석하기">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          attend.mutate();
        }}
      >
        <input
          className="input text-center font-mono text-3xl tracking-[0.5em]"
          inputMode="numeric"
          maxLength={4}
          placeholder="0000"
          aria-label="출석 코드"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
        />
        {attend.isError && <p className="field-error" role="alert">{errorMessage(attend.error)}</p>}
        <Button type="submit" block size="lg" disabled={code.length !== 4} loading={attend.isPending}>
          출석
        </Button>
      </form>
    </Card>
  );
}

/** 튜터가 장소를 고칠 수 있을 때는 아래 장소 카드에 나오므로 여기서는 뺀다. */
function EndedSummary({ session: s, team, showPlace }: { session: Session; team: Team; showPlace: boolean }) {
  const min = findTrack(team.program, team.track).minMinutesPerSession;
  const short = (s.durationMinutes ?? 0) < min;
  return (
    <Card>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-gray-500">시작</dt>
          <dd className="font-semibold">{formatDateTime(s.startedAt)}</dd>
        </div>
        <div>
          <dt className="text-gray-500">종료</dt>
          <dd className="font-semibold">{formatDateTime(s.endedAt)}</dd>
        </div>
        <div>
          <dt className="text-gray-500">활동 시간</dt>
          <dd className={short ? 'font-semibold text-red-600' : 'font-semibold'}>
            {formatMinutes(s.durationMinutes)} {short && `(${min}분 미만)`}
          </dd>
        </div>
        {showPlace && (
          <div>
            <dt className="text-gray-500">장소</dt>
            <dd className="font-semibold">{sessionPlace(s)}</dd>
          </div>
        )}
      </dl>
    </Card>
  );
}

function PlaceCard({ session: s }: { session: Session }) {
  const invalidate = useInvalidateSession();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [mode, setMode] = useState<SessionMode>(s.mode);
  const [place, setPlace] = useState<Place>(s.place ?? { building: '', detail: '' });
  const [tool, setTool] = useState(s.onlineTool ?? '');
  const save = useMutation({
    mutationFn: () => 
      sessionApi.updatePlace(s.id, {
        mode,
        place: mode === 'OFFLINE' ? place : null,
        onlineTool: mode === 'ONLINE' ? tool.trim() || null : null,
      }),
    onSuccess: () => {
      invalidate(s.teamId, s.id);
      setEditing(false);
      toast.show('장소를 바꿨습니다.', 'success');
    },
    onError: (e) => toast.show(errorMessage(e), 'error'),
  });
  // 대면 회차에는 화면 캡처를 쓸 수 없어 서버가 막는다(SCREEN_ONLY_ONLINE).
  const captures = s.mode === 'ONLINE' && mode === 'OFFLINE' ? s.evidences.filter((e) => e.source === 'SCREEN') : [];
  const removeCaptures = useMutation({
    mutationFn: async () => {
      for (const e of captures) await sessionApi.deleteEvidence(s.id, e.id);
    },
    onSuccess: () => toast.show('화면 캡처를 지웠습니다. 장소를 저장한 뒤 카메라로 다시 찍어 주세요.', 'success'),
    onError: (e) => toast.show(errorMessage(e), 'error'),
    onSettled: () => invalidate(s.teamId, s.id),
  });
  if (s.weeklyReportStatus === 'SUBMITTED') return null;
  return (
    <Card
      title="장소"
      action={
        !editing && (
          <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
            변경
          </Button>
        )
      }
    >
      {!editing ? (
        <p className="text-sm">{sessionPlace(s)}</p>
      ) : (
        <div className="space-y-3">
          <Segmented<SessionMode>
            name="운영 방법"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'OFFLINE', label: '오프라인' },
              { value: 'ONLINE', label: '온라인' },
            ]}
          />
          {mode === 'OFFLINE' ? <PlaceInput value={place} onChange={setPlace} /> : <OnlineToolInput value={tool} onChange={setTool} />}
          {captures.length > 0 && (
            <ConfirmBox
              confirmLabel="화면 캡처 지우기"
              cancelLabel="온라인으로 두기"
              loading={removeCaptures.isPending}
              onConfirm={() => removeCaptures.mutate()}
              onCancel={() => setMode('ONLINE')}
            >
              대면 회차에는 화면 캡처를 쓸 수 없습니다. 화면 캡처를 지우고 다시 찍어 주세요. 지운 캡처는 되돌릴 수 없습니다.
            </ConfirmBox>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => setEditing(false)}>
              취소
            </Button>
            <Button loading={save.isPending} disabled={captures.length > 0 || (mode === 'OFFLINE' && !place.building.trim())} onClick={() => save.mutate()}>
              저장
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

function EvidenceCard({ session: s }: { session: Session }) {
  const kinds: EvidenceKind[] = ['GROUP', 'CONTENT'];
  const locked = s.weeklyReportStatus === 'SUBMITTED';
  return (
    <Card title="현장 촬영 증빙">
      {!locked && !kinds.every((kind) => s.evidences.some((e) => e.kind === kind)) && (
        <p className="mb-3 text-xs text-gray-500">두 사진이 모두 있어야 주간보고서를 완료할 수 있습니다.</p>
      )}
      <div className="grid grid-cols-2 gap-3">
        {kinds.map((kind) => {
          const ev = s.evidences.find((e) => e.kind === kind);
          return (
            <div key={kind} className="overflow-hidden rounded-xl border border-gray-200">
              {ev ? (
                <SignedImage src={ev.imageUrl} alt={EVIDENCE_LABEL[kind]} className="aspect-[4/3] w-full bg-black object-contain" />
              ) : (
                <div className="flex aspect-[4/3] items-center justify-center bg-gray-100 text-sm text-gray-400">미촬영</div>
              )}
              <div className="flex items-center justify-between gap-1 p-2">
                <div className="min-w-0">
                  <p className="break-keep text-sm font-semibold">{EVIDENCE_LABEL[kind]}</p>
                  {ev && <p className="text-[11px] text-gray-500">{formatDateTime(ev.capturedAt)}</p>}
                </div>
                {!locked && (
                  <LinkButton to={`capture/${kind.toLowerCase()}`} size="sm" variant={ev ? 'ghost' : 'primary'} className="shrink-0 whitespace-nowrap">
                    {ev ? '다시' : '촬영'}
                  </LinkButton>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function AttendanceCard({ session: s, team, editable }: { session: Session; team: Team; editable: boolean }) {
  const invalidate = useInvalidateSession();
  const toast = useToast();
  const [cancelling, setCancelling] = useState<number | null>(null);
  const change = useMutation({
    mutationFn: ({ userId, attended }: { userId: number; attended: boolean }) =>
      attended ? sessionApi.markAttendance(s.id, userId) : sessionApi.cancelAttendance(s.id, userId),
    onSuccess: (_, v) => {
      invalidate(s.teamId, s.id);
      setCancelling(null);
      toast.show(v.attended ? '출석으로 처리했습니다.' : '출석을 취소했습니다.', 'success');
    },
    onError: (e) => toast.show(errorMessage(e), 'error'),
  });
  const came = (userId: number) => s.attendances.some((a) => a.userId === userId);
  const tutees = countedTutees(
    team.members,
    s,
    s.attendances.map((a) => a.userId),
  );
  // 참여했는데 승인만 늦은 튜티를 튜터가 출석 처리할 수 있게 따로 보여준다. 출석 처리하면 참여 대상이 된다.
  const late = team.myRole === 'TUTOR' ? team.members.filter((m) => m.role === 'TUTEE' && m.status === 'APPROVED' && !tutees.includes(m)) : [];
  const attended = tutees.filter((t) => came(t.userId)).length;
  const need = minTuteeAttendance(tutees.length);
  const enough = attended >= need;
  return (
    <Card title={`출석 ${attended} / ${tutees.length}`}>
      {tutees.length > 0 && (
        <p className={`mb-2 rounded-lg px-3 py-2 text-xs ${enough ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700'}`} role="status">
          튜티 {tutees.length}명 중 {need}명 이상 참여해야 활동으로 인정됩니다.
          {!enough && ` ${need - attended}명이 더 필요합니다.`}
        </p>
      )}
      <ul className="divide-y divide-gray-100">
        {[...tutees, ...late].map((t) => {
          const a = s.attendances.find((x) => x.userId === t.userId);
          return (
            <li key={t.userId} className="py-2 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span>{t.name}</span>
                <div className="flex items-center gap-1">
                  {a ? (
                    <Badge tone="green">{formatTime(a.attendedAt)} 출석</Badge>
                  ) : late.includes(t) ? (
                    <Badge tone="gray">이 회차 뒤에 승인됨</Badge>
                  ) : (
                    <Badge tone={s.status === 'ENDED' ? 'red' : 'gray'}>{s.status === 'ENDED' ? '결석' : '미출석'}</Badge>
                  )}
                  {editable && (
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={a ? `${t.name} 출석 취소` : `${t.name} 출석 처리`}
                      disabled={change.isPending || cancelling === t.userId}
                      onClick={() => (a ? setCancelling(t.userId) : change.mutate({ userId: t.userId, attended: true }))}
                    >
                      {a ? '취소' : '출석 처리'}
                    </Button>
                  )}
                </div>
              </div>
              {editable && a && cancelling === t.userId && (
                <ConfirmBox
                  className="mt-2"
                  confirmLabel="출석 취소"
                  cancelLabel="그대로 두기"
                  loading={change.isPending}
                  onConfirm={() => change.mutate({ userId: t.userId, attended: false })}
                  onCancel={() => setCancelling(null)}
                >
                  {t.name}의 출석을 취소할까요? 출석한 시각 기록이 지워집니다.
                </ConfirmBox>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function LockedNotice({ session: s }: { session: Session }) {
  return (
    <p className="rounded-xl bg-yellow-50 p-3 text-sm text-yellow-800" role="note">
      주간보고서를 제출한 회차라 바꿀 수 없습니다. 고치려면{' '}
      <Link to={`/teams/${s.teamId}/sessions/${s.id}/report`} className="font-semibold underline">
        주간보고서
      </Link>
      에서 "다시 수정"을 눌러 주세요.
    </p>
  );
}

/** 잘못 기록한 회차를 보고서 제출 전까지 고친다. */
function FixSessionCard({ session: s, team }: { session: Session; team: Team }) {
  const [open, setOpen] = useState<'end' | 'delete' | null>(null);
  const navigate = useNavigate();
  const afterRemoved = useAfterSessionRemoved();
  const toast = useToast();
  const remove = useMutation({
    mutationFn: () => sessionApi.remove(s.id),
    onSuccess: () => {
      navigate(`/teams/${team.id}/sessions`, { replace: true });
      afterRemoved(team.id, s.id);
      toast.show(`${s.number}회차를 삭제했습니다.`, 'success');
    },
  });
  return (
    <Card title="회차 기록 고치기">
      <p className="mb-3 text-xs text-gray-500">주간보고서를 제출하기 전까지 고칠 수 있고, 고친 내용은 이력으로 남습니다.</p>
      <div className="flex flex-wrap gap-2">
        {s.endedAt && (
          <Button variant="secondary" size="sm" disabled={open === 'end'} onClick={() => setOpen('end')}>
            종료 시각 앞당기기
          </Button>
        )}
        <Button
          variant="secondary"
          size="sm"
          disabled={open === 'delete'}
          onClick={() => {
            remove.reset();
            setOpen('delete');
          }}
        >
          회차 삭제
        </Button>
      </div>
      {open === 'end' && s.endedAt && <EndTimeForm session={s} endedAt={s.endedAt} team={team} onClose={() => setOpen(null)} />}
      {open === 'delete' && (
        <ConfirmBox className="mt-3" confirmLabel="삭제" loading={remove.isPending} onConfirm={() => remove.mutate()} onCancel={() => setOpen(null)}>
          <p>
            {s.number}회차를 삭제할까요? 출석, 사진, 작성 중인 보고서가 함께 지워지고 되돌릴 수 없습니다. 뒤 회차는 번호가 하나씩 당겨지고, 연결된 과제는 남습니다.
          </p>
          {remove.isError && (
            <p className="mt-2 font-semibold" role="alert">
              {errorMessage(remove.error)}
            </p>
          )}
        </ConfirmBox>
      )}
    </Card>
  );
}

function EndTimeForm({ session: s, endedAt, team, onClose }: { session: Session; endedAt: string; team: Team; onClose: () => void }) {
  const invalidate = useInvalidateSession();
  const toast = useToast();
  const [value, setValue] = useState(isoToLocalInput(endedAt));
  const [confirming, setConfirming] = useState(false);
  const min = findTrack(team.program, team.track).minMinutesPerSession;
  const next = value ? alignEndTime(value, s.startedAt, endedAt) : null;
  const valid = !!next && next > new Date(s.startedAt) && next < new Date(endedAt);
  const changed = value !== isoToLocalInput(endedAt);
  const minutes = valid ? elapsedMinutes(s.startedAt, next) : 0;
  const save = useMutation({
    mutationFn: () => sessionApi.changeEndTime(s.id, alignEndTime(value, s.startedAt, endedAt).toISOString()),
    onSuccess: () => {
      invalidate(s.teamId, s.id);
      toast.show('종료 시각을 바꿨습니다.', 'success');
      onClose();
    },
    onError: (e) => {
      setConfirming(false);
      toast.show(errorMessage(e), 'error');
    },
  });
  return (
    <div className="mt-3 space-y-3">
      <Field
        label="실제 종료 시각"
        htmlFor="endTime"
        error={changed && !valid ? '시작 시각보다 뒤이고 지금 종료 시각보다 앞이어야 합니다.' : undefined}
      >
        <input
          id="endTime"
          type="datetime-local"
          className="input"
          min={isoToLocalInput(s.startedAt)}
          max={isoToLocalInput(endedAt)}
          value={value}
          disabled={confirming}
          onChange={(e) => setValue(e.target.value)}
        />
      </Field>
      {confirming ? (
        <ConfirmBox confirmLabel="바꾸기" loading={save.isPending} onConfirm={() => save.mutate()} onCancel={() => setConfirming(false)}>
          활동 시간이 {formatMinutes(s.durationMinutes)}에서 {formatMinutes(minutes)}으로 줄고 다시 늘릴 수 없습니다.
          {minutes < min && ` ${min}분에 못 미쳐 이수 횟수에 포함되지 않습니다.`} 바꿀까요?
        </ConfirmBox>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={onClose}>
            닫기
          </Button>
          <Button disabled={!valid} onClick={() => setConfirming(true)}>
            앞당기기
          </Button>
        </div>
      )}
    </div>
  );
}

function ReportLinks({ session: s, team, isTutor }: { session: Session; team: Team; isTutor: boolean }) {
  return (
    <div className="grid gap-2">
      <LinkButton to={`/teams/${team.id}/sessions/${s.id}/report`} size="lg" variant={isTutor ? 'primary' : 'secondary'}>
        {isTutor ? (s.weeklyReportStatus === 'SUBMITTED' ? '주간보고서 보기' : '주간보고서 작성') : '주간보고서 보기'}
      </LinkButton>
      {isTutor && (
        <Link to={`/teams/${team.id}/assignments/new?sessionId=${s.id}`} className="text-center text-sm font-medium text-brand-700">
          이 회차에 과제 내기 →
        </Link>
      )}
    </div>
  );
}
