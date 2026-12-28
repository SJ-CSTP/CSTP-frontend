import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { downloadFile, errorMessage } from '@/api/client';
import { reportApi } from '@/api/endpoints';
import { qk } from '@/api/queryKeys';
import type { ProgramType, WeeklyReport, WeeklyReportInput } from '@/api/types';
import { Badge, Button, Card, ErrorState, Field, Loading, PageHeader, Segmented } from '@/components/ui';
import { WeeklyReportPreview } from '@/components/WeeklyReportPreview';
import { useToast } from '@/components/Toast';
import { useInvalidateSession, useWeeklyReport } from '@/hooks/queries';
import { useNumberParam, useTeamContext } from '@/hooks/useTeamContext';
import { formatDate, formatMinutes, formatTime, sessionPlace } from '@/lib/format';
import { weeklyReportFileName } from '@/lib/reportFile';

const baseSchema = z.object({
  learningMethod: z.string().trim().min(1, '학습 방식을 입력해 주세요.').max(200),
  textbook: z.string().trim().max(200),
  topic: z.string().trim().min(1, '주제를 입력해 주세요.').max(200),
  content: z.string().trim().min(10, '학습 내용을 10자 이상 입력해 주세요.').max(2000),
  achievements: z.string().trim().min(1, '주요 성과를 입력해 주세요.').max(1000),
  suggestions: z.string().trim().max(1000),
  tutorEvaluation: z.string().trim().max(1000),
  nextPlan: z.string().trim().max(1000),
  /** 키는 evalKey(userId). 보고서를 다시 받아 튜티 순서가 바뀌어도 다른 사람 글과 섞이지 않는다. */
  evaluations: z.record(z.string(), z.string().max(1000, '1000자까지 쓸 수 있습니다.')),
});
type WeeklyForm = z.infer<typeof baseSchema>;

/** 신입생SW역량 양식에는 개선점 칸이 없고 튜터 활동평가와 다음 차주 활동계획이 있다. */
const freshmanSchema = baseSchema.extend({
  tutorEvaluation: baseSchema.shape.tutorEvaluation.min(1, '튜터 활동평가를 입력해 주세요.'),
  nextPlan: baseSchema.shape.nextPlan.min(1, '다음 차주 활동계획을 입력해 주세요.'),
});

const evalKey = (userId: number) => `u${userId}`;

/**
 * 그 프로그램 양식에 없는 칸과 튜터가 고치지 않은 활동평가는 보내지 않는다(서버가 저장된 값을 그대로 둔다).
 * 고치지 않은 초안까지 보내면, 화면을 열어 둔 사이 채점이 바뀌었을 때 옛 초안이 수정본으로 굳는다.
 */
function toInput(program: ProgramType, { tutorEvaluation, nextPlan, evaluations, ...rest }: WeeklyForm, editedIds: number[]): WeeklyReportInput {
  const tuteeEvaluations = editedIds.map((userId) => ({ userId, text: evaluations[evalKey(userId)] ?? '' }));
  const input = { ...rest, tuteeEvaluations };
  return program === 'FRESHMAN_SW' ? { ...input, tutorEvaluation, nextPlan } : input;
}

export function WeeklyReportPage() {
  const { teamId, team, isTutor } = useTeamContext();
  const sessionId = useNumberParam('sessionId');
  const q = useWeeklyReport(sessionId);
  const [view, setView] = useState<'edit' | 'preview'>(isTutor ? 'edit' : 'preview');
  const toast = useToast();
  const [downloading, setDownloading] = useState(false);
  const qc = useQueryClient();
  const invalidate = useInvalidateSession();
  const reopen = useMutation({
    mutationFn: () => reportApi.reopenWeekly(sessionId),
    onSuccess: (next) => {
      qc.setQueryData(qk.weekly(sessionId), next);
      invalidate(teamId, sessionId);
      setView('edit');
      toast.show('보고서를 다시 열었습니다.', 'success');
    },
    onError: (e) => toast.show(errorMessage(e), 'error'),
  });

  if (q.isPending || !team) return <Loading />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const r = q.data;
  const submitted = r.status === 'SUBMITTED';
  // 신입생SW역량 파일에는 모두의 활동평가가 들어가 튜터만 받는다. 튜티에게는 서버가 자기 평가만 보낸다.
  const canDownload = isTutor || r.program !== 'FRESHMAN_SW';

  const download = async () => {
    setDownloading(true);
    try {
      await downloadFile(reportApi.weeklyDocxPath(sessionId), weeklyReportFileName(r));
    } catch (e) {
      toast.show(errorMessage(e), 'error');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <PageHeader
        title={`${r.sessionNumber}회차 주간보고서`}
        back={`/teams/${teamId}/sessions/${sessionId}`}
        action={<Badge tone={submitted ? 'green' : 'yellow'}>{submitted ? '제출 완료' : '작성 중'}</Badge>}
      />
      {isTutor && !submitted && (
        <div className="mb-4">
          <Segmented
            name="보기"
            value={view}
            onChange={setView}
            options={[
              { value: 'edit', label: '작성' },
              { value: 'preview', label: '미리보기' },
            ]}
          />
        </div>
      )}
      {view === 'edit' && isTutor && !submitted ? (
        <WeeklyEditor report={r} onPreview={() => setView('preview')} />
      ) : (
        <WeeklyReportPreview report={r} />
      )}
      {isTutor && submitted && (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-gray-50 p-4">
          <p className="text-sm text-gray-600">제출한 보고서와 회차 기록은 바꿀 수 없습니다. 고치려면 다시 열어 주세요. 고친 뒤 "작성 완료"를 다시 눌러야 합니다.</p>
          <Button variant="secondary" size="sm" className="shrink-0" loading={reopen.isPending} onClick={() => reopen.mutate()}>
            다시 수정
          </Button>
        </div>
      )}
      {canDownload ? (
        <Button variant="secondary" block className="mt-4" onClick={download} loading={downloading}>
          양식 파일 내려받기
        </Button>
      ) : (
        <p className="mt-3 text-xs text-gray-500">활동평가는 튜터와 본인 것만 보입니다. 양식 파일은 튜터가 내려받아 제출합니다.</p>
      )}
    </>
  );
}

function WeeklyEditor({ report: r, onPreview }: { report: WeeklyReport; onPreview: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const invalidate = useInvalidateSession();
  const freshman = r.program === 'FRESHMAN_SW';
  const { register, handleSubmit, formState, reset, getValues, setValue } = useForm<WeeklyForm>({
    resolver: zodResolver(freshman ? freshmanSchema : baseSchema),
    defaultValues: pick(r),
  });
  // 창을 다시 볼 때마다 보고서를 새로 받는다(사진 URL 도 매번 바뀐다). 쓰던 칸은 두고 나머지만 새 값으로 바꾼다.
  const { dirtyFields } = formState;
  useEffect(() => reset(pick(r), { keepDirtyValues: true }), [r, reset]);
  const input = (v: WeeklyForm) =>
    toInput(
      r.program,
      v,
      r.tuteeEvaluations.map((e) => e.userId).filter((id) => dirtyFields.evaluations?.[evalKey(id)]),
    );

  const save = useMutation({
    mutationFn: (v: WeeklyForm) => reportApi.saveWeekly(r.sessionId, input(v)),
    onSuccess: (next) => {
      qc.setQueryData(qk.weekly(r.sessionId), next);
      reset(pick(next));
    },
  });
  const submit = useMutation({
    mutationFn: async (v: WeeklyForm) => {
      await reportApi.saveWeekly(r.sessionId, input(v));
      return reportApi.submitWeekly(r.sessionId);
    },
    onSuccess: (next) => {
      qc.setQueryData(qk.weekly(r.sessionId), next);
      invalidate(r.teamId, r.sessionId);
      toast.show('주간보고서를 제출 완료로 표시했습니다.', 'success');
      onPreview();
    },
    onError: (e) => toast.show(errorMessage(e), 'error'),
  });

  const addHybridNote = () => {
    const note = '온라인 동시 참여 진행';
    const field = freshman ? 'content' : 'suggestions';
    const current = getValues(field).trim();
    if (!current.includes(note)) setValue(field, current ? `${current}\n${note}` : note, { shouldDirty: true });
  };

  const hasGroup = r.evidences.some((e) => e.kind === 'GROUP');
  const hasContent = r.evidences.some((e) => e.kind === 'CONTENT');

  return (
    <form className="space-y-4" noValidate onSubmit={handleSubmit((v) => submit.mutate(v))}>
      <Card title="자동으로 채워진 항목">
        <dl className="grid grid-cols-[5rem_1fr] gap-x-3 gap-y-1.5 text-sm">
          <dt className="text-gray-500">일시</dt>
          <dd>
            {formatDate(r.date)} {formatTime(r.startedAt)}~{formatTime(r.endedAt)} ({formatMinutes(r.durationMinutes)})
          </dd>
          <dt className="text-gray-500">장소</dt>
          <dd>{sessionPlace(r)}</dd>
          <dt className="text-gray-500">작성자</dt>
          <dd>{r.author}</dd>
          <dt className="text-gray-500">참석자</dt>
          <dd>{r.attendees.join(', ') || '-'}</dd>
          <dt className="text-gray-500">결석자</dt>
          <dd>{r.absentees.join(', ') || '없음'}</dd>
          <dt className="text-gray-500">증빙</dt>
          <dd className="flex gap-1">
            <Badge tone={hasGroup ? 'green' : 'red'}>단체사진 {hasGroup ? '있음' : '없음'}</Badge>
            <Badge tone={hasContent ? 'green' : 'red'}>학습 내용 {hasContent ? '있음' : '없음'}</Badge>
          </dd>
        </dl>
      </Card>

      <Card title="튜터 입력 항목">
        <div className="space-y-3">
          <Field label="학습 방식" htmlFor="learningMethod" error={formState.errors.learningMethod?.message}>
            <input id="learningMethod" className="input" placeholder="예: 개념 설명 후 문제 풀이" {...register('learningMethod')} />
          </Field>
          <Field label="교재 및 참고자료" htmlFor="textbook" error={formState.errors.textbook?.message}>
            <input id="textbook" className="input" {...register('textbook')} />
          </Field>
          <Field label="주제" htmlFor="topic" error={formState.errors.topic?.message}>
            <input id="topic" className="input" {...register('topic')} />
          </Field>
          <Field label="내용" htmlFor="content" hint={freshman ? HYBRID_HINT : undefined} error={formState.errors.content?.message}>
            <textarea id="content" rows={5} className="input" {...register('content')} />
          </Field>
          {freshman && <HybridNoteButton onClick={addHybridNote} />}
          <Field label="주요 성과" htmlFor="achievements" error={formState.errors.achievements?.message}>
            <textarea id="achievements" rows={3} className="input" {...register('achievements')} />
          </Field>
          {freshman ? (
            <>
              <Field label="튜터 활동평가" htmlFor="tutorEvaluation" hint="이번 활동을 튜터로서 돌아본 내용" error={formState.errors.tutorEvaluation?.message}>
                <textarea id="tutorEvaluation" rows={3} className="input" {...register('tutorEvaluation')} />
              </Field>
              <Field label="다음 차주 활동계획" htmlFor="nextPlan" error={formState.errors.nextPlan?.message}>
                <textarea id="nextPlan" rows={3} className="input" {...register('nextPlan')} />
              </Field>
            </>
          ) : (
            <>
              <Field
                label="개선점 및 건의"
                htmlFor="suggestions"
                hint={`진행하며 어려웠던 점, 건의사항. ${HYBRID_HINT}`}
                error={formState.errors.suggestions?.message}
              >
                <textarea id="suggestions" rows={2} className="input" {...register('suggestions')} />
              </Field>
              <HybridNoteButton onClick={addHybridNote} />
            </>
          )}
        </div>
      </Card>

      {r.tuteeEvaluations.length > 0 && (
        <Card title="튜티별 활동평가">
          <p className="mb-3 text-xs text-gray-500">
            이 회차 과제에 남긴 점수와 코멘트(C언어 과제는 자동채점 결과 포함)로 채워졌습니다. 필요한 부분만 다듬어 주세요. 비우고 저장하면 자동 초안으로 돌아갑니다.
          </p>
          <div className="space-y-4">
            {r.tuteeEvaluations.map((e) => (
              <div key={e.userId}>
                <div className="mb-1 flex flex-wrap items-center gap-1">
                  <span className="mr-1 text-sm font-medium">{e.name}</span>
                  {e.sources.length === 0 && <Badge tone="gray">연결된 과제 없음</Badge>}
                  {e.sources.map((src) => (
                    <Badge key={src.assignmentId} tone={!src.submitted ? 'red' : src.score === null ? 'yellow' : 'green'}>
                      {src.title} {!src.submitted ? '미제출' : src.score === null ? '채점 전' : `${src.score}/${src.maxScore}`}
                      {src.total ? ` (${src.passed}/${src.total} 통과)` : ''}
                    </Badge>
                  ))}
                  {e.editedByTutor && <Badge tone="blue">수정함</Badge>}
                </div>
                <Field label={`${e.name} 활동평가`} htmlFor={`eval-${e.userId}`} hideLabel error={formState.errors.evaluations?.[evalKey(e.userId)]?.message}>
                  <textarea id={`eval-${e.userId}`} rows={3} className="input" {...register(`evaluations.${evalKey(e.userId)}`)} />
                </Field>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="secondary"
          loading={save.isPending}
          onClick={handleSubmit((v) =>
            save.mutate(v, { onSuccess: () => toast.show('임시 저장했습니다.', 'success'), onError: (e) => toast.show(errorMessage(e), 'error') }),
          )}
        >
          임시 저장
        </Button>
        <Button type="submit" loading={submit.isPending} disabled={!hasGroup || !hasContent}>
          작성 완료
        </Button>
      </div>
      {(!hasGroup || !hasContent) && <p className="text-center text-xs text-red-600">단체사진과 학습 내용 사진을 모두 찍어야 완료할 수 있습니다.</p>}
    </form>
  );
}

const HYBRID_HINT = '일부 튜티가 온라인으로 함께 참여했다면 아래 버튼으로 문구를 넣어 주세요.';

function HybridNoteButton({ onClick }: { onClick: () => void }) {
  return (
    <Button type="button" variant="ghost" size="sm" onClick={onClick}>
      "온라인 동시 참여 진행" 넣기
    </Button>
  );
}

function pick(r: WeeklyReport): WeeklyForm {
  return {
    learningMethod: r.learningMethod,
    textbook: r.textbook,
    topic: r.topic,
    content: r.content,
    achievements: r.achievements,
    suggestions: r.suggestions,
    // 이 칸이 없는 서버 버전에서도 화면이 열리게 한다.
    tutorEvaluation: r.tutorEvaluation ?? '',
    nextPlan: r.nextPlan ?? '',
    evaluations: Object.fromEntries(r.tuteeEvaluations.map((e) => [evalKey(e.userId), e.text])),
  };
}
