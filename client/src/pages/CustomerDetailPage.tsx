import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchApi } from '../lib/api';
import { formatCurrency, formatDate } from '../lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { ArrowLeft, CreditCard, User, History } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/Table';

export default function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data, isLoading } = useQuery({
    queryKey: ['customer', id],
    queryFn: () => fetchApi(`/customers/${id}`),
    enabled: !!id,
  });

  if (isLoading) return <div className="p-8 text-center"><div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-brand-600"></div></div>;
  if (!data?.customer) return <div className="p-8 text-center text-slate-500">Customer not found</div>;

  const { customer, recentPayments } = data;

  const getRiskBadge = (risk: string) => {
    switch (risk) {
      case 'low': return <Badge variant="success">Low</Badge>;
      case 'medium': return <Badge variant="warning">Medium</Badge>;
      case 'high': return <Badge variant="danger">High</Badge>;
      default: return <Badge>{risk}</Badge>;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'recovered': return <Badge variant="success">Recovered</Badge>;
      case 'failed': return <Badge variant="danger">Failed</Badge>;
      case 'recovery_in_progress': return <Badge variant="warning">In Progress</Badge>;
      case 'abandoned': return <Badge variant="neutral">Abandoned</Badge>;
      case 'success': return <Badge variant="success">Success</Badge>;
      default: return <Badge>{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4 mb-2">
        <Button variant="ghost" size="sm" onClick={() => navigate('/customers')} className="-ml-4 text-slate-500 hover:text-slate-900">
          <ArrowLeft className="w-4 h-4 mr-1" /> Back
        </Button>
      </div>

      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{customer.name}</h1>
          <p className="text-slate-500">{customer.email} • ID: {customer.customerId}</p>
        </div>
        {getRiskBadge(customer.riskLevel)}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6">
            <p className="text-sm font-medium text-slate-500 mb-1">Lifetime Value (LTV)</p>
            <p className="text-2xl font-bold text-slate-900">{formatCurrency(customer.lifetimeValue)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <p className="text-sm font-medium text-slate-500 mb-1">Success Rate</p>
            <p className="text-2xl font-bold text-slate-900">
              {customer.totalTransactions > 0 ? Math.round((customer.successfulTransactions / customer.totalTransactions) * 100) : 0}%
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <p className="text-sm font-medium text-slate-500 mb-1">Total Transactions</p>
            <p className="text-2xl font-bold text-slate-900">{customer.totalTransactions}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <p className="text-sm font-medium text-slate-500 mb-1">Last Payment</p>
            <p className="text-lg font-bold text-slate-900 mt-1.5">
              {customer.lastPaymentAt ? formatDate(customer.lastPaymentAt).split(',')[0] : 'Never'}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><History className="w-5 h-5 text-slate-400" /> Recent Payments</CardTitle>
        </CardHeader>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Transaction ID</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Date</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {recentPayments?.length > 0 ? recentPayments.map((p: any) => (
              <TableRow key={p.transactionId} className="cursor-pointer" onClick={() => navigate(`/payments/${p._id || p.transactionId}`)}>
                <TableCell className="font-mono text-xs text-brand-600 font-medium">{p.transactionId}</TableCell>
                <TableCell className="font-medium">{formatCurrency(p.amount)}</TableCell>
                <TableCell>{getStatusBadge(p.status)}</TableCell>
                <TableCell className="text-sm text-slate-500">{formatDate(p.createdAt)}</TableCell>
              </TableRow>
            )) : (
              <TableRow>
                <TableCell colSpan={4} className="h-16 text-center text-slate-500">No payment history.</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
