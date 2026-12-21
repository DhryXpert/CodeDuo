import { useState } from 'react';
import { HiOutlineMenu, HiOutlineX } from 'react-icons/hi';
import SideMenu from './SideMenu';
import ThemeToggle from '../ThemeToggle';

export default function Navbar({ activeMenu }) {
  const [openSideMenu, setOpenSideMenu] = useState(false);

  return (
    <header className="flex bg-white dark:bg-[#1a1a24] border-b border-gray-200/70 dark:border-slate-800 backdrop-blur-[2px] py-3.5 px-6 sticky top-0 z-30 justify-between items-center">
      <div className="flex items-center gap-4">
        <button
          type="button"
          className="block lg:hidden text-slate-900 dark:text-slate-100 cursor-pointer"
          onClick={() => setOpenSideMenu((prev) => !prev)}
          aria-label="Toggle Menu"
        >
          {openSideMenu ? <HiOutlineX className="text-2xl" /> : <HiOutlineMenu className="text-2xl" />}
        </button>

        <div className="flex items-center gap-2.5">
          <img
            src="/icons8-mentor-80.png"
            alt="CodeDuo Logo"
            className="w-8 h-8 rounded-lg object-contain bg-purple-50 dark:bg-[#252532] p-0.5 border border-purple-200/70 dark:border-slate-700"
          />
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">CodeDuo</h2>
        </div>
      </div>

      <ThemeToggle />

      {openSideMenu && (
        <div className="fixed top-[61px] left-0 z-40 lg:hidden shadow-xl">
          <SideMenu activeMenu={activeMenu} onNavigate={() => setOpenSideMenu(false)} />
        </div>
      )}
    </header>
  );
}
