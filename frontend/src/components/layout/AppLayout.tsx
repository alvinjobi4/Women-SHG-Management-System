import React, { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Navbar } from './Navbar';

export const AppLayout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  const getPageTitle = (path: string) => {
    if (path === '/') return 'Overview & Analytics';
    if (path.startsWith('/groups')) return 'Self-Help Groups';
    if (path.startsWith('/members')) return 'Member Directory';
    if (path.startsWith('/savings')) return 'Savings Management';
    if (path.startsWith('/loans')) return 'Micro-Loans';
    if (path.startsWith('/repayments')) return 'Repayments Ledger';
    if (path.startsWith('/transactions')) return 'Financial Transactions';
    if (path.startsWith('/reports')) return 'Performance Reports';
    if (path.startsWith('/settings')) return 'NGO Settings';
    return '';
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Sidebar */}
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col lg:pl-72 min-w-0">
        <Navbar onToggleSidebar={() => setSidebarOpen(!sidebarOpen)} pageTitle={getPageTitle(location.pathname)} />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto animate-in fade-in duration-300">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
