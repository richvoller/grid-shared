'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Map, Activity, Settings, FileText } from 'lucide-react';

const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Grids', href: '/grids', icon: Map },
  { name: 'Scans', href: '/scans', icon: Activity },
  { name: 'Reports', href: '/reports', icon: FileText },
  { name: 'Settings', href: '/settings', icon: Settings },
];

export function Sidebar({ isCollapsed = false }: { isCollapsed?: boolean }) {
  const pathname = usePathname();

  return (
    <div 
      className={`
        flex h-screen flex-col border-l border-slate-800 bg-slate-900 pt-5 pb-4 transition-all duration-300 ease-in-out z-40
        ${isCollapsed ? 'w-0 opacity-0 overflow-hidden absolute -right-64' : 'w-64 opacity-100 relative right-0'}
      `}
    >
      <div className="flex shrink-0 items-center px-6">
        <h1 className="text-xl font-bold text-slate-100 whitespace-nowrap">Local Rank Grids</h1>
      </div>
      <div className="mt-8 flex flex-1 flex-col overflow-hidden">
        <nav className="flex-1 space-y-1 px-3">
          {navigation.map((item) => {
            const isActive = pathname.startsWith(item.href);
            return (
              <Link
                key={item.name}
                href={item.href}
                className={`
                  group flex items-center px-3 py-2 text-sm font-medium rounded-md whitespace-nowrap
                  ${isActive 
                    ? 'bg-blue-500/15 text-blue-400' 
                    : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                  }
                `}
              >
                <item.icon
                  className={`
                    mr-3 h-5 w-5 flex-shrink-0
                    ${isActive ? 'text-blue-400' : 'text-slate-500 group-hover:text-slate-400'}
                  `}
                  aria-hidden="true"
                />
                {item.name}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
