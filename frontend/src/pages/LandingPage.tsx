import { Link } from 'react-router-dom';
import { CameraScene, LogoMark, ReportScene, StudyScene } from '@/components/illustrations';
import { HeroIntro } from './landing/HeroIntro';

const icon = {
  clock: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
  code: 'M8 9l-4 3 4 3M16 9l4 3-4 3M13 6l-2 12',
  doc: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
};

const steps = [
  { title: '회차를 시작해요', desc: '시작과 종료만 누르면 활동 시간이 계산되고, 진행 중에만 유효한 출석 코드가 나와요.', Scene: StudyScene },
  { title: '현장을 찍어요', desc: '서비스 안 카메라로 단체사진과 학습 내용 사진을 찍으면 서버 시각이 남아요.', Scene: CameraScene },
  { title: '보고서가 완성돼요', desc: '쌓인 기록이 센터 양식의 주간보고서로 바뀌고, 학기 말엔 결과보고서로 모여요.', Scene: ReportScene },
];

const features = [
  { title: '회차 기록', desc: '시간, 장소, 출석', icon: icon.clock },
  { title: '과제', desc: '제출과 C언어 자동채점', icon: icon.code },
  { title: '보고서', desc: '주간, 결과보고서', icon: icon.doc },
  { title: '이수 현황', desc: '진행률과 체크리스트', icon: icon.chart },
];

function Icon({ d, className }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

function SectionTitle({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div className="mb-7">
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="text-3xl font-black tracking-tight">{title}</h2>
    </div>
  );
}

export function LandingPage() {
  return (
    <div className="min-h-dvh bg-white">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2">
        본문으로 건너뛰기
      </a>
      <header className="sticky top-0 z-40 border-b border-gray-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
          <Link to="/intro" className="flex items-center gap-2.5 text-lg font-black text-gray-900">
            <LogoMark className="h-8 w-8" />
            튜터링 도우미
          </Link>
          <nav aria-label="소개 메뉴" className="hidden gap-7 text-[15px] font-medium sm:flex">
            <a href="#steps" className="text-gray-900 hover:text-brand-600">
              이용 방법
            </a>
            <a href="#features" className="text-gray-900 hover:text-brand-600">
              주요 기능
            </a>
            <a href="#preview" className="text-gray-900 hover:text-brand-600">
              미리보기
            </a>
          </nav>
          <Link to="/login" className="rounded-full bg-brand-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-700">
            로그인
          </Link>
        </div>
      </header>

      <main id="main">
        <HeroIntro />

        <section id="steps" className="mx-auto max-w-6xl px-5 pb-10 pt-16 lg:pt-20">
          <SectionTitle eyebrow="이용 방법" title="세 단계면 보고서까지 끝나요" />
          <ol className="grid gap-5 md:grid-cols-3">
            {steps.map(({ title, desc, Scene }, i) => (
              <li key={title} className="rounded-3xl bg-gray-50 p-5">
                <div className="rounded-2xl bg-brand-50 p-3">
                  <Scene decorative className="h-auto w-full" />
                </div>
                <p className="mx-1 mt-5 text-[13px] font-bold text-brand-600">STEP {i + 1}</p>
                <h3 className="mx-1 mt-1.5 text-xl font-black">{title}</h3>
                <p className="mx-1 mb-1 mt-2 text-[15px] leading-relaxed text-gray-600">{desc}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="features" className="mx-auto max-w-6xl px-5 py-10">
          <SectionTitle eyebrow="주요 기능" title="튜터링에 필요한 것만 모았어요" />
          <div className="flex flex-wrap gap-5">
            <ul className="grid min-w-0 flex-[999_1_600px] grid-cols-2 content-center gap-4 rounded-3xl bg-brand-600 p-8 sm:grid-cols-4">
              {features.map((f) => (
                <li key={f.title} className="text-center text-white">
                  <span className="inline-flex h-[76px] w-[76px] items-center justify-center rounded-full bg-white/15">
                    <Icon d={f.icon} className="h-[34px] w-[34px]" />
                  </span>
                  <p className="mt-3 text-[17px] font-bold">{f.title}</p>
                  <p className="mt-0.5 text-[13px] text-brand-100">{f.desc}</p>
                </li>
              ))}
            </ul>
            <div className="flex-[1_1_260px] rounded-3xl bg-gray-50 p-7">
              <p className="mb-3 text-lg font-black">시작하기 전에</p>
              <ul className="text-[15px]">
                <li className="border-t border-gray-200">
                  <Link to="/signup" className="block py-3 text-gray-900 hover:text-brand-600">
                    재학생 인증 후 가입하기
                  </Link>
                </li>
                <li className="border-t border-gray-200">
                  <Link to="/login" className="block py-3 text-gray-900 hover:text-brand-600">
                    초대코드가 있다면 로그인 후 팀 참여
                  </Link>
                </li>
                <li className="border-t border-gray-200 py-3 text-gray-600">센터 양식은 보고서 화면에서 내려받아요</li>
              </ul>
            </div>
          </div>
        </section>

        <section id="preview" className="mx-auto max-w-6xl px-5 pb-24 pt-10">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow">미리보기</p>
              <h2 className="text-3xl font-black tracking-tight">팀 홈에서는 이렇게 보여요</h2>
            </div>
            <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-bold text-gray-600">예시 화면</span>
          </div>
          <div className="flex flex-wrap gap-5">
            <div className="flex-[1_1_300px] rounded-3xl bg-gray-50 p-7">
              <p className="text-sm text-gray-600">신입생SW역량 튜터링, 목표 구간 A</p>
              <p className="mb-4 mt-1 text-3xl font-black">7 / 10회차</p>
              <div className="h-2.5 overflow-hidden rounded-full bg-brand-100" aria-hidden="true">
                <div className="h-full w-[70%] rounded-full bg-brand-600" />
              </div>
              <p className="mt-3.5 text-sm text-gray-600">누적 활동 시간과 주간보고서 완료 수가 함께 보여요.</p>
            </div>
            <ul className="min-w-0 flex-[999_1_520px] rounded-3xl bg-gray-50 px-7 py-1">
              {[
                { t: '4회차 주간보고서에 학습 내용 사진이 없어요', s: '두 사진이 모두 있어야 보고서가 완료됩니다.' },
                { t: 'C언어 과제 마감 2일 전이에요', s: '아직 제출하지 않은 튜티를 알려 줘요.' },
                { t: '5회차 활동 시간이 90분보다 짧아요', s: '종료 시각을 확인하거나 사유를 남길 수 있어요.' },
              ].map((n, i) => (
                <li key={n.t} className={i ? 'border-t border-gray-200 py-4' : 'py-4'}>
                  <p className="font-bold">{n.t}</p>
                  <p className="mt-1 text-sm text-gray-600">{n.s}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="bg-navy text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-5 py-14">
          <div>
            <p className="text-2xl font-black">이번 학기 튜터링, 기록부터 시작하세요</p>
            <p className="mt-2 text-[15px] text-brand-200">포털 재학생 인증 한 번으로 가입하고, 초대코드로 팀에 참여해요.</p>
          </div>
          <Link to="/signup" className="rounded-full bg-white px-6 py-3.5 font-bold text-gray-900 hover:bg-brand-50">
            시작하기
          </Link>
        </div>
        <p className="border-t border-navy-700 px-5 py-4 text-center text-[13px] text-brand-200">
          세종대학교 창의나눔튜터링 운영 및 학습 지원 플랫폼, 2027-1학기 세종창의학기제
        </p>
      </footer>
    </div>
  );
}
