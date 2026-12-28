import { useEffect, useState, type RefObject } from 'react';

/**
 * sticky 무대가 붙어 있는 동안 구간을 스크롤한 정도를 0~1 로 돌려준다.
 * section: 스크롤 길이를 정하는 바깥 구간, stage: 그 안에서 sticky 로 붙는 무대.
 * minWidth 보다 좁은 화면, 움직임 줄이기 설정, 스크롤할 수 없는 화면에서는
 * animated=false, progress=1(완성 상태)을 준다.
 */
export function useScrollProgress(
  section: RefObject<HTMLElement>,
  stage: RefObject<HTMLElement>,
  { stickyTop, minWidth = 1024 }: { stickyTop: number; minWidth?: number },
) {
  const [state, setState] = useState({ progress: 1, animated: false });

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const wide = window.matchMedia(`(min-width: ${minWidth}px)`);
    let frame = 0;

    const set = (progress: number, animated: boolean) =>
      setState((s) => (s.progress === progress && s.animated === animated ? s : { progress, animated }));

    const measure = () => {
      frame = 0;
      const el = section.current;
      const st = stage.current;
      if (!el || !st || reduce.matches || !wide.matches) return set(1, false);
      const rect = el.getBoundingClientRect();
      const travel = rect.height - st.offsetHeight;
      const scrollable = document.documentElement.scrollHeight > window.innerHeight;
      if (travel <= 0 || !scrollable) return set(1, false);
      set(Math.min(1, Math.max(0, (stickyTop - rect.top) / travel)), true);
    };
    const onChange = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener('scroll', onChange, { passive: true });
    window.addEventListener('resize', onChange);
    reduce.addEventListener('change', onChange);
    wide.addEventListener('change', onChange);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onChange);
      window.removeEventListener('resize', onChange);
      reduce.removeEventListener('change', onChange);
      wide.removeEventListener('change', onChange);
    };
  }, [section, stage, stickyTop, minWidth]);

  return state;
}
