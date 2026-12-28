import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { authApi } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import { Button, Field } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthContext';
import { LogoMark } from '@/components/illustrations';

const schema = z.object({
  loginId: z.string().min(1, '아이디를 입력해 주세요.'),
  password: z.string().min(1, '비밀번호를 입력해 주세요.'),
});
type Form = z.infer<typeof schema>;

export function LoginPage() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';
  const { register, handleSubmit, formState } = useForm<Form>({ resolver: zodResolver(schema) });
  const login = useMutation({
    mutationFn: authApi.login,
    onSuccess: (res) => {
      signIn(res);
      navigate(from, { replace: true });
    },
  });

  return (
    <AuthShell title="로그인" subtitle="창의나눔튜터링 활동을 기록하고 보고서를 만들어 보세요.">
      <form onSubmit={handleSubmit((v) => login.mutate(v))} className="space-y-4" noValidate>
        <Field label="아이디" htmlFor="loginId" error={formState.errors.loginId?.message}>
          <input id="loginId" className="input" autoComplete="username" {...register('loginId')} />
        </Field>
        <Field label="비밀번호" htmlFor="password" error={formState.errors.password?.message}>
          <input id="password" type="password" className="input" autoComplete="current-password" {...register('password')} />
        </Field>
        {login.isError && <p className="field-error" role="alert">{errorMessage(login.error)}</p>}
        <Button type="submit" block size="lg" loading={login.isPending}>
          로그인
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-gray-600">
        처음이신가요?{' '}
        <Link to="/signup" className="font-semibold text-brand-700">
          재학생 인증 후 가입
        </Link>
      </p>
      {import.meta.env.VITE_USE_MOCK === 'true' && (
        <p className="mt-4 rounded-xl bg-yellow-50 p-3 text-xs text-yellow-800">
          목 서버 모드: 튜터 <b>tutor</b> / 튜티 <b>tutee1</b>, 비밀번호 <b>password</b>
        </p>
      )}
    </AuthShell>
  );
}

export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <div className="mb-8 text-center">
        <Link to="/intro" className="mx-auto mb-4 inline-flex items-center gap-2 font-black text-gray-900">
          <LogoMark className="h-9 w-9" />
          튜터링 도우미
        </Link>
        <h1 className="text-3xl font-black tracking-tight">{title}</h1>
        {subtitle && <p className="mt-2 text-sm text-gray-600">{subtitle}</p>}
      </div>
      <div className="rounded-3xl bg-gray-50 p-6 sm:p-8">{children}</div>
      <p className="mt-6 text-center text-sm">
        <Link to="/intro" className="font-semibold text-gray-600 hover:text-brand-600">
          서비스 소개 보기
        </Link>
      </p>
    </main>
  );
}
