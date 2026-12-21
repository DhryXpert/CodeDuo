import { LuCode, LuVideo, LuMessageSquare } from 'react-icons/lu';
import ThemeToggle from '../ThemeToggle';

export default function AuthLayout({ children }) {
  return (
    <div className="flex min-h-screen">
      <div className="w-full md:w-[60vw] px-6 sm:px-12 pt-8 pb-12 flex flex-col">
        <div className="flex justify-between items-center mb-8">
          <div className="flex items-center gap-2.5">
            <img
              src="/icons8-mentor-80.png"
              alt="CodeDuo Logo"
              className="w-9 h-9 rounded-xl object-contain bg-purple-50 dark:bg-[#252532] p-1 border border-purple-200/70 dark:border-slate-700"
            />
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">CodeDuo</h2>
          </div>
          <ThemeToggle />
        </div>

        <div className="flex-1 flex flex-col justify-center max-w-md w-full mx-auto">
          {children}
        </div>
      </div>

      <div className="hidden md:flex w-[40vw] min-h-screen bg-violet-50 dark:bg-[#161522] overflow-hidden p-10 relative flex-col justify-center gap-5">
        <div className="w-48 h-48 rounded-[40px] bg-purple-600/80 absolute -top-8 -left-6" />
        <div className="w-44 h-44 rounded-[40px] border-[18px] border-fuchsia-500/70 absolute top-[28%] right-8" />
        <div className="w-48 h-48 rounded-[40px] bg-violet-500/80 absolute -bottom-8 -left-6" />

        <div className="relative z-10 space-y-4">
          <FeatureCard
            icon={<LuCode />}
            title="Real-Time Shared Editor"
            subtitle="Collaborate live with Monaco Editor"
          />
          <FeatureCard
            icon={<LuVideo />}
            title="1-on-1 Video Calling"
            subtitle="Crystal-clear peer-to-peer WebRTC"
          />
          <FeatureCard
            icon={<LuMessageSquare />}
            title="Integrated Session Chat"
            subtitle="Persistent messages & session history"
          />
        </div>
      </div>
    </div>
  );
}

function FeatureCard({ icon, title, subtitle }) {
  return (
    <div className="flex items-center gap-4 bg-white/95 dark:bg-[#1f1f2e]/95 p-4 rounded-xl shadow-md shadow-purple-400/10 border border-gray-200/60 dark:border-slate-800">
      <div className="w-12 h-12 flex items-center justify-center text-2xl text-white bg-[#875cf5] rounded-full shrink-0 shadow-md shadow-purple-500/20">
        {icon}
      </div>
      <div>
        <h6 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h6>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
      </div>
    </div>
  );
}
