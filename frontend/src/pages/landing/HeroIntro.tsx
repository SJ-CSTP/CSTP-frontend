import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useScrollProgress } from '@/hooks/useScrollProgress';

/**
 * 소개 화면 인트로.
 * 처음 열면 기록 카드들이 제목 뒤에서 사방으로 터져 나와 흩어지고,
 * 스크롤하면 소용돌이치며 가속해 가운데로 빨려 들어가 주간보고서 한 장이 된다.
 * 보고서가 생기는 순간 충격파가 퍼지고, 체크가 채워진 뒤 "완료" 도장이 찍힌다.
 * 위로 스크롤하면 거꾸로 다시 흩어진다.
 * 제목과 버튼은 처음부터 끝까지 읽을 수 있는 자리에 있다.
 * 좁은 화면과 움직임 줄이기 설정에서는 완성된 보고서만 정적으로 보여 준다.
 */

const HEADER_H = 64;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);
const easeInCubic = (t: number) => t * t * t;
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
/** 살짝 지나쳤다 돌아오는 느낌 */
const easeOutBack = (t: number) => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2);
const range = (p: number, from: number, to: number) => clamp((p - from) / (to - from));

/**
 * 무대 위 기록 카드. x, y 는 무대 기준 %, z 는 깊이(클수록 가깝고 크다),
 * r 은 기울기, tx/ty 는 3D 틸트(도).
 */
const records = [
  { x: 12, y: 20, z: 1.25, r: -14, tx: 18, ty: -22, label: '출석 코드', value: '4821' },
  { x: 24, y: 50, z: 0.7, r: 9, tx: -12, ty: 16, label: '활동 시간', value: '2시간 10분' },
  { x: 8, y: 84, z: 1.5, r: -8, tx: 14, ty: 20, label: '현장 사진', value: '14:02 서버 시각' },
  { x: 33, y: 92, z: 0.65, r: 12, tx: -18, ty: -10, label: '출석', value: '튜티 3명' },
  { x: 31, y: 12, z: 0.6, r: 7, tx: 10, ty: 12, label: '회차', value: '4회차 진행 중' },
  { x: 88, y: 18, z: 1.0, r: 11, tx: -16, ty: 18, label: '과제 제출', value: '3 / 3명' },
  { x: 78, y: 50, z: 1.35, r: -10, tx: 20, ty: -14, label: '학습 내용 사진', value: '칠판 1장' },
  { x: 92, y: 78, z: 0.75, r: 8, tx: -10, ty: -20, label: '평균 점수', value: '86점' },
  { x: 67, y: 92, z: 1.15, r: -12, tx: 16, ty: 12, label: '튜터 코멘트', value: '포인터 복습' },
  { x: 70, y: 11, z: 0.62, r: -6, tx: -14, ty: -12, label: '장소', value: '학술정보원 3층' },
  { x: 4, y: 52, z: 0.9, r: 15, tx: 12, ty: -16, label: '채점 결과', value: '테스트 8/8 통과' },
  { x: 97, y: 46, z: 0.85, r: -15, tx: -12, ty: 14, label: '종료 시각', value: '16:10' },
];

const reportRows = ['활동 일시와 장소', '참석자 출석', '학습 내용', '현장 사진 2장'];

const DOC = { x: 50, y: 73 };
/** 처음 열 때 카드가 터져 나오는 지점(제목 뒤) */
const BURST = { x: 50, y: 46 };

/** 처음 열 때 한 번 재생되는 0→1 시간 진행도 */
function useEntrance(enabled: boolean, ms = 1400) {
  const [t, setT] = useState(enabled ? 0 : 1);
  useEffect(() => {
    if (!enabled) {
      setT(1);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const v = clamp((now - start) / ms);
      setT(v);
      if (v < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [enabled, ms]);
  return t;
}

export function HeroIntro() {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const { progress: p, animated } = useScrollProgress(sectionRef, stageRef, { stickyTop: HEADER_H });
  const intro = useEntrance(animated);

  // 스크롤 타임라인
  const lift = ease(range(p, 0.08, 0.5)); // 제목이 위로 비켜남
  const docIn = range(p, 0.5, 0.62); // 보고서 등장
  const wave = range(p, 0.5, 0.68); // 충격파
  const stamp = range(p, 0.86, 0.95); // 도장
  const stampWave = range(p, 0.9, 1);
  const hint = 1 - range(p, 0, 0.06);
  const glow = range(p, 0.3, 0.55) * (1 - range(p, 0.62, 0.8)); // 빨려 들어가는 동안 가운데가 밝아짐

  return (
    <section ref={sectionRef} aria-labelledby="intro-title" className="relative bg-navy lg:h-[320vh]">
      <div
        ref={stageRef}
        className="relative overflow-hidden lg:sticky lg:h-[calc(100dvh-64px)] lg:min-h-[640px]"
        style={{ top: HEADER_H, perspective: '1000px' }}
      >
        {/* 배경의 빛 */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(60% 55% at ${lerp(30, 50, p)}% ${lerp(30, 70, p)}%, rgba(68,102,214,0.55), transparent 70%),
              radial-gradient(45% 45% at ${lerp(80, 60, p)}% ${lerp(75, 30, p)}%, rgba(44,79,191,0.45), transparent 70%)`,
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.12]"
          style={{
            backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)',
            backgroundSize: '28px 28px',
            transform: `translateY(${-p * 80}px) scale(${1 + glow * 0.04})`,
          }}
        />
        {animated && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute h-[70vmin] w-[70vmin] rounded-full"
            style={{
              left: `${DOC.x}%`,
              top: `${DOC.y}%`,
              transform: `translate(-50%, -50%) scale(${lerp(0.4, 1, glow)})`,
              opacity: glow,
              background: 'radial-gradient(circle, rgba(169,185,234,0.55), rgba(68,102,214,0.15) 45%, transparent 70%)',
            }}
          />
        )}

        {/* 흩어진 기록 카드 */}
        {animated && (
          <div aria-hidden="true">
            {records.map((c, i) => {
              // 처음 열 때: 제목 뒤에서 사방으로 터져 나옴(카드마다 조금씩 늦게)
              const burst = easeOutBack(clamp((intro - i * 0.035) / 0.6));
              const sx = lerp(BURST.x, c.x, burst);
              const sy = lerp(BURST.y, c.y, burst) - p * c.z * 14; // 패럴럭스
              // 스크롤: 카드마다 다른 시점에 출발해 가속하며 소용돌이쳐 빨려 들어감
              const g = easeInCubic(range(p, 0.1 + (i % 6) * 0.03, 0.5 + (i % 4) * 0.02));
              const dx = sx - DOC.x;
              const dy = (sy - DOC.y) * 0.6; // 가로세로 비율 보정
              const radius = Math.hypot(dx, dy) * (1 - g);
              const angle = Math.atan2(dy, dx) + (i % 2 ? 1 : -1) * 1.6 * g;
              const left = DOC.x + Math.cos(angle) * radius;
              const top = DOC.y + (Math.sin(angle) * radius) / 0.6;
              const scale = lerp(c.z, 0.25, g) * lerp(0.2, 1, clamp(burst));
              const opacity = (1 - range(g, 0.85, 1)) * clamp(intro * 4 - i * 0.12);
              const focus = Math.abs(c.z - 1) * 4 * (1 - g) + g * 2; // 원근 흐림, 빨려 들 때 잔상
              return (
                <div
                  key={c.label}
                  className="absolute flex items-center gap-3 whitespace-nowrap rounded-2xl bg-white px-4 py-3 shadow-[0_18px_40px_rgba(8,16,40,0.35)] will-change-transform"
                  style={{
                    left: `${left}%`,
                    top: `${top}%`,
                    opacity,
                    zIndex: Math.round(c.z * 10),
                    filter: focus > 0.6 ? `blur(${Math.min(focus, 3).toFixed(1)}px)` : undefined,
                    transform: `translate(-50%, -50%) rotateX(${lerp(c.tx, 0, g)}deg) rotateY(${lerp(c.ty, 0, g)}deg) rotate(${lerp(c.r, (i % 2 ? 1 : -1) * 90, g)}deg) scale(${scale})`,
                  }}
                >
                  <span className="h-2.5 w-2.5 rounded-full bg-brand-500" />
                  <span>
                    <span className="block text-xs text-gray-500">{c.label}</span>
                    <span className="block text-base font-bold text-gray-900">{c.value}</span>
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* 보고서가 생기는 순간의 충격파 */}
        {animated &&
          [0, 0.12].map((d) => {
            const w = clamp((wave - d) / (1 - d));
            return (
              <div
                key={d}
                aria-hidden="true"
                className="pointer-events-none absolute h-[300px] w-[300px] rounded-full border-2 border-brand-200"
                style={{
                  left: `${DOC.x}%`,
                  top: `${DOC.y}%`,
                  opacity: w > 0 && w < 1 ? 0.8 * (1 - w) : 0,
                  transform: `translate(-50%, -50%) scale(${lerp(0.3, 4.5, easeOutCubic(w))})`,
                }}
              />
            );
          })}

        {/* 제목과 버튼 */}
        <div
          className="relative z-20 mx-auto max-w-3xl px-6 pb-10 pt-16 text-center text-white lg:absolute lg:left-1/2 lg:w-full lg:p-0"
          style={
            animated
              ? {
                  top: `${lerp(46, 27, lift)}%`,
                  opacity: clamp(intro * 2),
                  transform: `translate(-50%, -50%) scale(${lerp(1.08, 0.86, lift) * lerp(0.94, 1, easeOutCubic(clamp(intro * 1.5)))})`,
                }
              : undefined
          }
        >
          <p className="mb-5 inline-block rounded-full bg-white/10 px-4 py-1.5 text-sm font-bold text-brand-200 ring-1 ring-white/20">
            세종대학교 창의나눔튜터링
          </p>
          <h1 id="intro-title" className="text-[38px] font-black leading-[1.12] tracking-tight sm:text-6xl lg:text-[72px]">
            흩어진 튜터링 기록이
            <br />
            <span className="text-[#ffe58a]">보고서 한 장으로</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl break-keep text-[17px] leading-relaxed text-brand-200">
            회차를 기록하고 현장 사진을 찍으면, 센터 양식의 주간보고서와 결과보고서가 만들어져요.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/login" className="rounded-full bg-white px-6 py-3.5 font-bold text-gray-900 hover:bg-brand-50">
              로그인하고 시작하기
            </Link>
            <Link to="/signup" className="rounded-full px-6 py-3.5 font-bold text-white ring-1 ring-white/40 hover:bg-white/10">
              처음이라면 가입하기
            </Link>
          </div>
        </div>

        {/* 모여서 완성되는 주간보고서 */}
        <div
          className="relative z-10 mx-auto mb-12 w-[300px] lg:absolute lg:mb-0"
          style={
            animated
              ? {
                  left: `${DOC.x}%`,
                  top: `${DOC.y}%`,
                  opacity: clamp(docIn * 3),
                  transform: `translate(-50%, -50%) scale(${lerp(0.15, 1, easeOutBack(docIn))})`,
                }
              : undefined
          }
          role="img"
          aria-label="체크 항목이 모두 채워지고 완료 도장이 찍힌 주간보고서 그림"
        >
          <div className="rounded-3xl bg-white p-6 shadow-[0_30px_60px_rgba(8,16,40,0.45)]">
            <p className="text-xs font-bold text-brand-600">4회차</p>
            <p className="mt-0.5 text-lg font-black text-gray-900">주간보고서</p>
            <ul className="mt-4 space-y-2.5">
              {reportRows.map((row, i) => {
                const on = animated ? range(p, 0.64 + i * 0.05, 0.68 + i * 0.05) : 1;
                return (
                  <li key={row} className="flex items-center gap-2.5 text-sm text-gray-700">
                    <span
                      className="inline-flex h-5 w-5 items-center justify-center rounded-full"
                      style={{ background: on > 0.5 ? '#2fa36b' : '#e1e6f0', transform: `scale(${lerp(0.6, 1, easeOutBack(on))})` }}
                    >
                      <svg viewBox="0 0 12 12" className="h-3 w-3" style={{ opacity: on }}>
                        <path d="M2.5 6.2l2.2 2.2 4.8-5" stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round" />
                      </svg>
                    </span>
                    {row}
                  </li>
                );
              })}
            </ul>
          </div>
          {animated && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full border-4 border-[#ffe58a]"
              style={{
                opacity: stampWave > 0 && stampWave < 1 ? 1 - stampWave : 0,
                transform: `scale(${lerp(1, 2.6, easeOutCubic(stampWave))})`,
              }}
            />
          )}
          <span
            className="absolute -right-8 -top-8 flex h-24 w-24 items-center justify-center rounded-full border-4 border-white bg-[#ffe58a] text-xl font-black text-gray-900 shadow-lg"
            style={
              animated
                ? { opacity: stamp > 0 ? 1 : 0, transform: `rotate(${lerp(-40, -12, stamp)}deg) scale(${lerp(3, 1, easeOutBack(stamp))})` }
                : { transform: 'rotate(-12deg)' }
            }
          >
            완료
          </span>
        </div>

        {animated && (
          <p
            aria-hidden="true"
            className="absolute bottom-6 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-1 text-sm text-brand-200"
            style={{ opacity: hint * clamp(intro * 2 - 1) }}
          >
            스크롤해 보세요
            <svg viewBox="0 0 24 24" className="h-5 w-5 animate-bounce" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 9l6 6 6-6" />
            </svg>
          </p>
        )}
      </div>
    </section>
  );
}
