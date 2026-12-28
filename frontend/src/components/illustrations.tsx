import type { ReactNode, SVGProps } from 'react';

/** 시안 E 일러스트. 색은 디자인 토큰(brand, navy)과 같은 값을 쓴다. */
const C = {
  navy: '#17294a',
  blue: '#2c4fbf',
  blueLight: '#a9b9ea',
  tint: '#dde6fa',
  line: '#cdd8f3',
  skin: '#f8d9c4',
  sand: '#c9a46e',
  green: '#2fa36b',
  yellow: '#ffe58a',
};

/** decorative: 옆에 같은 내용의 글이 있으면 스크린리더가 그림을 건너뛰게 한다 */
type Extra = { decorative?: boolean };
type SceneProps = SVGProps<SVGSVGElement> & Extra & { label: string; children?: ReactNode };

function Scene({ label, children, decorative, ...rest }: SceneProps) {
  const a11y = decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label };
  return (
    <svg viewBox="0 0 480 412" {...a11y} {...rest}>
      {children}
    </svg>
  );
}

/** 튜터와 튜티가 책상에 앉아 공부하는 장면. clockAngle(도)로 시계 바늘을 돌린다. */
export function StudyScene({ clockAngle = 30, backdrop = false, ...rest }: SVGProps<SVGSVGElement> & Extra & { clockAngle?: number; backdrop?: boolean }) {
  const rad = ((clockAngle - 90) * Math.PI) / 180;
  return (
    <Scene label="튜터와 튜티가 책상에 앉아 공부하는 그림" {...rest}>
      {backdrop && <circle cx="240" cy="220" r="190" fill="#ffffff" />}
      <circle cx="380" cy="86" r="38" fill="#ffffff" stroke={C.blue} strokeWidth="4" />
      <path d={`M380 62v24l${Math.round(Math.cos(rad) * 14)} ${Math.round(Math.sin(rad) * 14)}`} stroke={C.blue} strokeWidth="4" fill="none" strokeLinecap="round" />
      <circle cx="170" cy="150" r="42" fill={C.navy} />
      <circle cx="170" cy="162" r="34" fill={C.skin} />
      <rect x="120" y="200" width="100" height="90" rx="30" fill={C.sand} />
      <circle cx="310" cy="150" r="42" fill={C.navy} />
      <circle cx="310" cy="162" r="34" fill={C.skin} />
      <rect x="260" y="200" width="100" height="90" rx="30" fill={C.blue} />
      <rect x="70" y="282" width="340" height="22" rx="8" fill={C.blueLight} />
      <path d="M180 282 l40 -28 h60 l-40 28 z" fill="#ffffff" stroke={C.blue} strokeWidth="3" />
    </Scene>
  );
}

/** 휴대폰 카메라로 단체사진을 찍는 장면 */
export function CameraScene(props: SVGProps<SVGSVGElement> & Extra) {
  return (
    <Scene label="휴대폰 카메라로 단체사진을 찍는 그림" {...props}>
      <rect x="150" y="40" width="180" height="330" rx="30" fill={C.navy} />
      <rect x="162" y="64" width="156" height="250" rx="12" fill={C.tint} />
      <circle cx="205" cy="170" r="22" fill={C.skin} />
      <rect x="183" y="196" width="44" height="50" rx="16" fill={C.sand} />
      <circle cx="275" cy="170" r="22" fill={C.skin} />
      <rect x="253" y="196" width="44" height="50" rx="16" fill={C.blue} />
      <path
        d="M172 84h24M172 84v24M308 84h-24M308 84v24M172 294h24M172 294v-24M308 294h-24M308 294v-24"
        stroke={C.blue}
        strokeWidth="4"
        fill="none"
      />
      <circle cx="240" cy="344" r="14" fill="#ffffff" />
      <rect x="200" y="270" width="80" height="20" rx="6" fill="#ffffff" />
      <text x="240" y="284" textAnchor="middle" fontSize="11" fill={C.navy}>
        14:02 서버 시각
      </text>
    </Scene>
  );
}

/** 체크 표시가 된 보고서 문서 장면 */
export function ReportScene(props: SVGProps<SVGSVGElement> & Extra) {
  const rows = [120, 96, 130, 84];
  return (
    <Scene label="체크 표시가 된 보고서 문서 그림" {...props}>
      <rect x="130" y="50" width="220" height="300" rx="20" fill="#ffffff" stroke={C.blue} strokeWidth="4" />
      <rect x="160" y="84" width="120" height="16" rx="8" fill={C.navy} />
      {rows.map((w, i) => {
        const cy = 140 + i * 48;
        return (
          <g key={cy}>
            <circle cx="172" cy={cy} r="11" fill={C.green} />
            <path d={`M166 ${cy} l5 5 l8 -9`} stroke="#ffffff" strokeWidth="3" fill="none" />
            <rect x="194" y={cy - 6} width={w} height="12" rx="6" fill={C.line} />
          </g>
        );
      })}
      <circle cx="350" cy="320" r="46" fill={C.yellow} />
      <text x="350" y="327" textAnchor="middle" fontSize="18" fontWeight="700" fill={C.navy}>
        완료
      </text>
    </Scene>
  );
}

/** 로고 마크: 파란 둥근 사각형 안의 웃는 얼굴 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 30 30" className={className} aria-hidden="true">
      <rect x="1" y="1" width="28" height="28" rx="9" fill={C.blue} />
      <path d="M9 17c2.5 4 9.5 4 12 0" stroke="#ffffff" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <circle cx="11" cy="12" r="1.8" fill="#ffffff" />
      <circle cx="19" cy="12" r="1.8" fill="#ffffff" />
    </svg>
  );
}
