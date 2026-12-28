import { errorMessage } from '@/api/client';
import type { Submission } from '@/api/types';
import { useRejudge } from '@/hooks/queries';
import { useToast } from './Toast';
import { Button } from './ui';

/** 채점 오류로 끝난 제출에만 보인다. 본인과 튜터가 누를 수 있다. */
export function RejudgeButton({ submission: s, teamId }: { submission: Submission; teamId: number }) {
  const rejudge = useRejudge(s.assignmentId, teamId);
  const toast = useToast();
  if (s.verdict !== 'SYSTEM_ERROR') return null;
  return (
    <Button
      variant="secondary"
      size="sm"
      className="mt-2"
      loading={rejudge.isPending}
      onClick={() =>
        rejudge.mutate(s.id, {
          onSuccess: () => toast.show('다시 채점합니다. 결과를 기다려 주세요.', 'success'),
          onError: (e) => toast.show(errorMessage(e), 'error'),
        })
      }
    >
      다시 채점
    </Button>
  );
}
