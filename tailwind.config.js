/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        lv: {
          bg: '#09090F',
          panel: '#12121D',
          card: '#181827',
          hover: '#202034',
          border: '#26263E',
          purple: '#7C3AED',
          purpleLight: '#9333EA',
          accent: '#A855F7',
          text: '#F5F5FA',
          muted: '#9494B0',
          blue: '#38BDF8'
        }
      },
      keyframes: {
        bounceEmoji: {
          '0%, 100%': { transform: 'scale(1) rotate(0deg)' },
          '25%': { transform: 'scale(1.18) rotate(-6deg)' },
          '75%': { transform: 'scale(1.18) rotate(6deg)' }
        },
        glowPulse: {
          '0%, 100%': { textShadow: '0 0 6px rgba(168,85,247,0.7)' },
          '50%': { textShadow: '0 0 14px rgba(168,85,247,1), 0 0 22px rgba(124,58,237,0.8)' }
        }
      },
      animation: {
        'emoji-pop': 'bounceEmoji 1.6s ease-in-out infinite',
        'name-glow': 'glowPulse 2.2s ease-in-out infinite'
      }
    }
  },
  plugins: []
};
