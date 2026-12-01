import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, CreditCard, Activity, Users, ShieldAlert, FileCode2, Settings } from 'lucide-react';
import { cn } from '../../lib/utils';

const navItems = [
  { name: 'Dashboard', to: '/', icon: LayoutDashboard },
  { name: 'Payments', to: '/payments', icon: CreditCard },
  { name: 'Recovery Cases', to: '/recovery-cases', icon: Activity },
  { name: 'AI Agent', to: '/agent', icon: FileCode2 },
  { name: 'Customers', to: '/customers', icon: Users },
  { name: 'Audit Logs', to: '/audit-logs', icon: ShieldAlert },
  { name: 'Settings', to: '/settings', icon: Settings },
];

export default function Sidebar() {
  return (
    <div className="w-64 bg-slate-900 flex-shrink-0 hidden md:flex flex-col h-full border-r border-slate-800">
      <div className="h-16 flex items-center px-6 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded bg-brand-500 flex items-center justify-center text-white font-bold text-xl">
            R
          </div>
          <span className="text-white font-semibold text-lg tracking-tight">RecoverAI</span>
        </div>
      </div>
      
      <div className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                isActive
                  ? 'bg-brand-600 text-white'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              )
            }
          >
            <item.icon className="w-5 h-5" />
            {item.name}
          </NavLink>
        ))}
      </div>
      
      <div className="p-4 border-t border-slate-800">
        <div className="bg-slate-800 rounded-lg p-4">
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-2">Demo Mode</p>
          <p className="text-sm text-slate-300">Using deterministic recovery engine.</p>
        </div>
      </div>
    </div>
  );
}
