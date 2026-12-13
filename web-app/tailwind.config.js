/** @type {import('tailwindcss').Config} */
import typography from '@tailwindcss/typography'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter Variable"', 'system-ui', 'sans-serif'],
        display: ['"Space Grotesk Variable"', '"Inter Variable"', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        shimmer: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(100%)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        enter: {
          '0%': { opacity: '0', transform: 'translateY(24px) scale(0.9)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        shake: {
          '0%, 100%': { transform: 'translateX(0)' },
          '20%, 60%': { transform: 'translateX(-10px)' },
          '40%, 80%': { transform: 'translateX(10px)' },
        },
        'lunge-right': {
          '0%, 100%': { transform: 'translate(0, 0)' },
          '40%': { transform: 'translate(60px, -30px) scale(1.08)' },
        },
        'lunge-left': {
          '0%, 100%': { transform: 'translate(0, 0)' },
          '40%': { transform: 'translate(-60px, 30px) scale(1.08)' },
        },
        'damage-pop': {
          '0%': { opacity: '0', transform: 'translateY(0) scale(0.6)' },
          '20%': { opacity: '1', transform: 'translateY(-12px) scale(1.2)' },
          '100%': { opacity: '0', transform: 'translateY(-60px) scale(1)' },
        },
        callout: {
          '0%': { opacity: '0', transform: 'scale(0.5) rotate(-4deg)' },
          '20%': { opacity: '1', transform: 'scale(1.1) rotate(-4deg)' },
          '80%': { opacity: '1', transform: 'scale(1) rotate(-4deg)' },
          '100%': { opacity: '0', transform: 'scale(1) rotate(-4deg)' },
        },
        faint: {
          '0%': { opacity: '1', transform: 'translateY(0)', filter: 'grayscale(0)' },
          '100%': { opacity: '0', transform: 'translateY(40px)', filter: 'grayscale(1)' },
        },
        confetti: {
          '0%': { transform: 'translateY(-10vh) rotate(0deg)', opacity: '1' },
          '100%': { transform: 'translateY(110vh) rotate(720deg)', opacity: '0.8' },
        },
        blink: { '50%': { opacity: '0' } },
      },
      animation: {
        shimmer: 'shimmer 1.6s infinite',
        float: 'float 3s ease-in-out infinite',
        enter: 'enter 500ms cubic-bezier(0.2, 0.9, 0.3, 1.2) both',
        shake: 'shake 450ms ease-in-out',
        'lunge-right': 'lunge-right 500ms ease-in-out',
        'lunge-left': 'lunge-left 500ms ease-in-out',
        'damage-pop': 'damage-pop 1100ms ease-out forwards',
        callout: 'callout 1200ms ease-out forwards',
        faint: 'faint 700ms ease-in forwards',
        blink: 'blink 1s step-end infinite',
        confetti: 'confetti 3s ease-in forwards',
      },
    },
  },
  plugins: [typography],
}
