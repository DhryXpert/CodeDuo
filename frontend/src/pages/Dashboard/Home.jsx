import DashboardLayout from '../../components/layouts/DashboardLayout';
import { useUser } from '../../context/UserContext';

export default function Home() {
  const { user } = useUser();

  return (
    <DashboardLayout activeMenu="Dashboard">
      <div className="max-w-4xl space-y-6">
        <div className="card">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
                Welcome, {user?.full_name}
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Signed in as <span className="font-medium">{user?.email}</span>
              </p>
            </div>
            <span className="px-3 py-1 text-xs font-semibold rounded-full capitalize bg-purple-100 text-[#875cf5] dark:bg-[#2a2040] dark:text-purple-300">
              Role: {user?.role}
            </span>
          </div>
        </div>

        <div className="card">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            {user?.role === 'mentor' ? 'Mentor Workspace' : 'Student Workspace'}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {user?.role === 'mentor'
              ? 'Authentication and role protection are active. Session creation & management will be enabled in Phase 3.'
              : 'Authentication and role protection are active. Joining sessions via invite link will be enabled in Phase 3.'}
          </p>
        </div>
      </div>
    </DashboardLayout>
  );
}
