import { useNavigate } from 'react-router-dom';
import { LuLayoutDashboard, LuLogOut, LuCirclePlus, LuLogIn } from 'react-icons/lu';
import { useUser } from '../../context/UserContext';
import CharAvatar from '../Cards/CharAvatar';

export default function SideMenu({ activeMenu, onNavigate }) {
  const { user, logout } = useUser();
  const navigate = useNavigate();

  const isMentor = user?.role === 'mentor';

  const menuItems = [
    { label: 'Dashboard', icon: LuLayoutDashboard, path: '/dashboard' },
    ...(isMentor
      ? [{ label: 'Create Session', icon: LuCirclePlus, path: '/dashboard?action=create' }]
      : [{ label: 'Join Session', icon: LuLogIn, path: '/dashboard?action=join' }]),
  ];

  const handleClick = (path) => {
    onNavigate?.();
    navigate(path);
  };

  const handleLogout = async () => {
    onNavigate?.();
    await logout();
    navigate('/login');
  };

  return (
    <aside className="w-64 h-[calc(100vh-61px)] bg-white dark:bg-[#1a1a24] border-r border-gray-200/70 dark:border-slate-800 p-5 sticky top-[61px] z-20 flex flex-col justify-between">
      <div>
        <div className="flex flex-col items-center justify-center gap-2.5 mt-2 mb-7">
          {user?.avatar_url ? (
            <img
              src={user.avatar_url}
              alt={user.full_name}
              className="w-20 h-20 rounded-full object-cover bg-slate-200"
            />
          ) : (
            <CharAvatar
              fullName={user?.full_name || ''}
              width="w-20"
              height="h-20"
              style="text-xl"
            />
          )}

          <div className="text-center">
            <h5 className="text-slate-900 dark:text-white font-medium leading-6">
              {user?.full_name || 'User'}
            </h5>
            <span className="inline-block mt-1 px-2.5 py-0.5 text-xs font-medium rounded-full capitalize bg-purple-100 text-[#875cf5] dark:bg-[#2a2040] dark:text-purple-300">
              {user?.role || 'student'}
            </span>
          </div>
        </div>

        <nav className="space-y-2">
          {menuItems.map((item) => {
            const isActive = activeMenu === item.label;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => handleClick(item.path)}
                className={`w-full flex items-center gap-3.5 text-[15px] py-3 px-5 rounded-lg cursor-pointer transition-colors ${
                  isActive
                    ? 'text-white bg-[#875cf5]'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#252532]'
                }`}
              >
                <item.icon className="text-xl shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <button
        type="button"
        onClick={handleLogout}
        className="w-full flex items-center gap-3.5 text-[15px] py-3 px-5 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer transition-colors"
      >
        <LuLogOut className="text-xl shrink-0" />
        <span>Logout</span>
      </button>
    </aside>
  );
}
