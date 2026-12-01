import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { fetchApi } from '../lib/api';
import { formatCurrency, formatDate } from '../lib/utils';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Search, ChevronLeft, ChevronRight, Eye } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/Table';

export default function PaymentsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const navigate = useNavigate();

  const { data, isLoading } = useQuery({
    queryKey: ['payments', page, search, status],
    queryFn: () => {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '15',
      });
      if (search) params.append('search', search);
      if (status) params.append('status', status);
      return fetchApi(`/payments?${params.toString()}`);
    },
    placeholderData: (prev) => prev,
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'recovered': return <Badge variant="success">Recovered</Badge>;
      case 'failed': return <Badge variant="danger">Failed</Badge>;
      case 'recovery_in_progress': return <Badge variant="warning">In Progress</Badge>;
      case 'abandoned': return <Badge variant="neutral">Abandoned</Badge>;
      default: return <Badge>{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-2xl font-bold text-slate-900">Payments</h1>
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
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Statuses</option>
              <option value="failed">Failed</option>
              <option value="recovery_in_progress">In Progress</option>
              <option value="recovered">Recovered</option>
              <option value="abandoned">Abandoned</option>
            </select>
          </div>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Customer</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Failure Reason</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && !data ? (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center">
                  <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-brand-600"></div>
                </TableCell>
              </TableRow>
            ) : data?.payments.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center text-slate-500">
                  No payments found.
                </TableCell>
              </TableRow>
            ) : (
              data?.payments.map((payment: any) => (
                <TableRow key={payment._id}>
                  <TableCell>
                    <div className="font-medium text-slate-900">{payment.customerName || 'Unknown'}</div>
                    <div className="text-xs text-slate-500 font-mono">{payment.customerId}</div>
                  </TableCell>
                  <TableCell className="font-medium text-slate-900">
                    {formatCurrency(payment.amount)}
                  </TableCell>
                  <TableCell>{getStatusBadge(payment.status)}</TableCell>
                  <TableCell className="text-slate-600 capitalize">
                    {payment.failureReason?.replace(/_/g, ' ')}
                  </TableCell>
                  <TableCell className="text-slate-500">
                    {formatDate(payment.createdAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => navigate(`/payments/${payment._id}`)}
                    >
                      <Eye className="w-4 h-4 mr-1" /> View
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
