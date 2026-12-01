import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { fetchApi } from '../lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Label } from '../components/ui/Input';

export default function SettingsPage() {
  const { user } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [recoveryUpdates, setRecoveryUpdates] = useState(true);
  const [weeklyDigest, setWeeklyDigest] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setMessage('');
    try {
      await fetchApi('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          name,
          notificationPreferences: {
            emailAlerts,
            recoveryUpdates,
            weeklyDigest,
          },
        }),
      });
      setMessage('Profile updated successfully.');
    } catch (err: any) {
      setMessage(`Error: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="mb-4">
        <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Profile Information</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-5">
            {message && (
              <div className={`p-3 rounded-lg text-sm font-medium ${message.startsWith('Error') ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'}`}>
                {message}
              </div>
            )}
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">Full Name</Label>
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email Address</Label>
                <Input id="email" type="email" value={user?.email || ''} disabled className="bg-slate-50 text-slate-500" />
                <p className="text-xs text-slate-400">Email cannot be changed.</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="role">Role</Label>
                <Input id="role" value={user?.role || ''} disabled className="bg-slate-50 text-slate-500 capitalize" />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100">
              <h4 className="text-sm font-semibold text-slate-800 mb-4">Notification Preferences</h4>
              <div className="space-y-3">
                <label className="flex items-center gap-3">
                  <input type="checkbox" className="w-4 h-4 text-brand-600 rounded border-slate-300" checked={emailAlerts} onChange={(e) => setEmailAlerts(e.target.checked)} />
                  <span className="text-sm text-slate-700">Email Alerts</span>
                </label>
                <label className="flex items-center gap-3">
                  <input type="checkbox" className="w-4 h-4 text-brand-600 rounded border-slate-300" checked={recoveryUpdates} onChange={(e) => setRecoveryUpdates(e.target.checked)} />
                  <span className="text-sm text-slate-700">Recovery Updates</span>
                </label>
                <label className="flex items-center gap-3">
                  <input type="checkbox" className="w-4 h-4 text-brand-600 rounded border-slate-300" checked={weeklyDigest} onChange={(e) => setWeeklyDigest(e.target.checked)} />
                  <span className="text-sm text-slate-700">Weekly Digest</span>
                </label>
              </div>
            </div>

            <div className="flex justify-end pt-4">
              <Button type="submit" isLoading={isLoading}>Save Changes</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
