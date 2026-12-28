/** @type {import('tailwindcss').Config} */
// 디자인 시안 E(통일안) 토큰: 파랑 brand, 남색 navy, 푸른 기운의 회색 gray.
// gray 를 통째로 바꿔서 기존 화면의 text-gray-*, bg-gray-* 도 같은 톤으로 맞춘다.
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#edf1fb',
          100: '#dfe6fa',
          200: '#c9d3ea',
          300: '#a9b9ea',
          500: '#4466d6',
          600: '#2c4fbf',
          700: '#1f3d99',
          800: '#17294a',
        },
        navy: { DEFAULT: '#17294a', 700: '#2b416a' },
        gray: {
          50: '#f5f7fc',
          100: '#edf1f7',
          200: '#e1e6f0',
          300: '#c9d3e3',
          400: '#94a0b8',
          500: '#5f6b85',
          600: '#4a5676',
          700: '#364262',
          800: '#24304f',
          900: '#17294a',
        },
      },
      fontFamily: {
        sans: ['Pretendard', '-apple-system', 'BlinkMacSystemFont', 'Apple SD Gothic Neo', 'Noto Sans KR', 'sans-serif'],
      },
      borderRadius: {
        '4xl': '2rem',
      },
    },
  },
  plugins: [],
};
