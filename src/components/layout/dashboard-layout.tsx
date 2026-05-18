'use client';

import { useState, useEffect } from 'react';
import { Sidebar } from './sidebar';
import { Menu } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [isCollapsed, setIsCollapsed] = useState(false);

  // Read initial state from localStorage if available
  useEffect(() => {
    const saved = localStorage.getItem('sidebar-collapsed');
    if (saved) {
      setIsCollapsed(saved === 'true');
    } else {
      // Auto-collapse on smaller screens
      if (window.innerWidth < 1024) {
        setIsCollapsed(true);
      }
    }
  }, []);

  const toggleSidebar = () => {
    const newVal = !isCollapsed;
    setIsCollapsed(newVal);
    localStorage.setItem('sidebar-collapsed', String(newVal));
  };

  return (
    <div className="flex h-screen overflow-hidden bg-slate-950">
      <div className="flex flex-1 flex-col overflow-y-auto overflow-x-hidden relative">
        <Button 
          variant="ghost" 
          size="icon" 
          className="absolute top-4 right-4 z-50 bg-slate-800/80 backdrop-blur-sm border-slate-700 text-slate-300 hover:bg-slate-700 hover:text-slate-100"
          onClick={toggleSidebar}
        >
          <Menu className="h-5 w-5" />
        </Button>
        <main className="flex-1 p-6 pt-16 lg:pt-6 lg:pr-16">
          {children}
        </main>
        <footer className="px-6 py-4 lg:pr-16 border-t border-slate-900 text-xs text-slate-600">
          Planned &amp; Designed By{' '}
          <a
            href="https://richvoller.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-slate-400 hover:text-slate-200 transition-colors"
          >
            Rich Voller
          </a>{' '}
          as part of a Local SEO Stack for{' '}
          <a
            href="https://livewire.marketing/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-slate-400 hover:text-slate-200 transition-colors"
          >
            Livewire Marketing
          </a>
          .
        </footer>
      </div>
      <Sidebar isCollapsed={isCollapsed} />
    </div>
  );
}
