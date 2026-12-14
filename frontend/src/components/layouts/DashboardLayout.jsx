import { useUser } from '../../context/UserContext';
import Navbar from './Navbar';
import SideMenu from './SideMenu';

export default function DashboardLayout({ children, activeMenu }) {
  const { user } = useUser();

  return (
    <div className="min-h-screen">
      <Navbar activeMenu={activeMenu} />

      {user && (
        <div className="flex">
          <div className="hidden lg:block">
            <SideMenu activeMenu={activeMenu} />
          </div>

          <main className="grow p-6">{children}</main>
        </div>
      )}
    </div>
  );
}
