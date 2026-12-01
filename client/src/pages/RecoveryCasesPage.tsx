import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { fetchApi } from '../lib/api';
import { formatCurrency, formatDate } from '../lib/utils';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Search, ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/Table';

export default function RecoveryCasesPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [priority, setPriority] = useState('');
  const navigate = useNavigate();

  const { data, isLoading } = useQuery({
    queryKey: ['recovery-cases', page, search, priority],
    queryFn: () => {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '15',
      });
      if (search) params.append('search', search);
      if (priority) params.append('priority', priority);
      return fetchApi(`/recovery-cases?${params.toString()}`);
    },
    placeholderData: (prev) => prev,
  });

  const getPriorityBadge = (prio: string) => {
    switch (prio) {
      case 'critical': return <Badge variant="danger">Critical</Badge>;
      case 'high': return <Badge variant="warning">High</Badge>;
      case 'medium': return <Badge variant="info">Medium</Badge>;
      case 'low': return <Badge variant="neutral">Low</Badge>;
      default: return <Badge>{prio}</Badge>;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'recovered': return <Badge variant="success">Recovered</Badge>;
      case 'pending': return <Badge variant="warning">Pending</Badge>;
      case 'executed': return <Badge variant="info">Executed</Badge>;
      case 'failed': return <Badge variant="danger">Failed</Badge>;
      default: return <Badge>{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-2xl font-bold text-slate-900">Recovery Cases</h1>
      </div>

      <Card>
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row gap-4 justify-between bg-slate-50/50">
          <div className="relative max-w-sm w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Input
              placeholder="Search by ID or customer..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-9"
            />
          </div>
          <div className="flex gap-2">
            <select
              className="input max-w-[150px] bg-white"
              value={priority}
              onChange={(e) => {
                setPriority(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Priorities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Customer</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Priority</TableHead>
              <TableHead>Score</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Action</TableHead>
              <TableHead className="text-right">Details</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && !data ? (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center">
                  <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-brand-600"></div>
                </TableCell>
              </TableRow>
            ) : data?.cases.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center text-slate-500">
                  No recovery cases found.
                </TableCell>
              </TableRow>
            ) : (
              data?.cases.map((rc: any) => (
                <TableRow key={rc._id}>
                  <TableCell>
                    <div className="font-medium text-slate-900">{rc.customerName || 'Unknown'}</div>
                    <div className="text-xs text-slate-500 font-mono">{rc.customerId}</div>
                  </TableCell>
                  <TableCell className="font-medium text-slate-900">
                    {rc.paymentAmount ? formatCurrency(rc.paymentAmount) : '-'}
                  </TableCell>
                  <TableCell>{getPriorityBadge(rc.priority)}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div 
                          className={`h-full ${rc.recoveryProbability >= 80 ? 'bg-green-500' : rc.recoveryProbability >= 50 ? 'bg-blue-500' : rc.recoveryProbability >= 20 ? 'bg-amber-500' : 'bg-red-500'}`}
                          style={{ width: `${rc.recoveryProbability}%` }}
                        ></div>
                      </div>
                      <span className="text-sm font-medium">{Math.round(rc.recoveryProbability)}</span>
                    </div>
                  </TableCell>
                  <TableCell>{getStatusBadge(rc.status)}</TableCell>
                  <TableCell className="text-slate-600 text-sm capitalize">
                    {rc.recommendedAction?.replace(/_/g, ' ')}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => navigate(`/recovery-cases/${rc._id}`)}
                    >
                      <ArrowRight className="w-4 h-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        {/* Pagination */}
        {data && data.totalPages > 1 && (
          <div className="p-4 border-t border-slate-100 flex items-center justify-between">
            <div className="text-sm text-slate-500">
              Showing <span className="font-medium">{(page - 1) * 15 + 1}</span> to{' '}
              <span className="font-medium">{Math.min(page * 15, data.total)}</span> of{' '}
              <span className="font-medium">{data.total}</span> results
            </div>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
                disabled={page === data.totalPages}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
