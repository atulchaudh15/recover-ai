import React from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { LogOut, User } from 'lucide-react';
import { Button } from '../ui/Button';

export default function Header() {
  const { user, logout } = useAuth();

  return (
    <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 flex-shrink-0 z-10">
      <div className="flex items-center md:hidden">
        {/* Mobile menu button would go here */}
        <span className="font-semibold text-slate-900">RecoverAI</span>
      </div>
      
      <div className="hidden md:flex flex-1" />
      
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100 border border-slate-200">
          <User className="w-4 h-4 text-slate-600" />
          <span className="text-sm font-medium text-slate-700">{user?.name}</span>
          <span className="text-xs bg-slate-200 text-slate-600 px-1.5 py-0.5 rounded uppercase font-semibold">
            {user?.role}
          </span>
        </div>
        
        <Button variant="ghost" size="sm" onClick={logout} className="text-slate-500 hover:text-slate-700">
          <LogOut className="w-4 h-4" />
        </Button>
      </div>
    </header>
  );
}
