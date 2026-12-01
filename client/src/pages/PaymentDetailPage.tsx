import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchApi } from '../lib/api';
import { formatCurrency, formatDate } from '../lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { ArrowLeft, Bot, CreditCard, Clock, Activity, ShieldAlert } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/Table';

export default function PaymentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['payment', id],
    queryFn: () => fetchApi(`/payments/${id}`),
    enabled: !!id,
  });

  const handleAnalyze = async () => {
    setIsAnalyzing(true);
    try {
      await fetchApi(`/payments/${id}/analyze`, { method: 'POST' });
      refetch();
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    } finally {
      setIsAnalyzing(false);
    }
  };

  if (isLoading) return <div className="p-8 text-center"><div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-brand-600"></div></div>;
  if (!data?.payment) return <div className="p-8 text-center text-slate-500">Payment not found</div>;

  const { payment, customer, recoveryCase, actionLogs } = data;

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
      <div className="flex items-center gap-4 mb-2">
        <Button variant="ghost" size="sm" onClick={() => navigate('/payments')} className="-ml-4 text-slate-500 hover:text-slate-900">
          <ArrowLeft className="w-4 h-4 mr-1" /> Back
        </Button>
      </div>

      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-3">
            Payment {payment.transactionId}
            {getStatusBadge(payment.status)}
          </h1>
          <p className="text-slate-500 text-sm mt-1">Failed on {formatDate(payment.failedAt)}</p>
        </div>
        <div className="flex gap-2">
          {!recoveryCase && payment.status === 'failed' && (
            <Button onClick={handleAnalyze} isLoading={isAnalyzing}>
              <Bot className="w-4 h-4 mr-2" /> Analyze with AI
            </Button>
          )}
          {recoveryCase && (
            <Button onClick={() => navigate(`/recovery-cases/${recoveryCase._id}`)} className="bg-amber-600 hover:bg-amber-700 text-white">
              <Activity className="w-4 h-4 mr-2" /> View Recovery Case
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="md:col-span-2 border-t-4 border-t-brand-500">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><CreditCard className="w-5 h-5 text-slate-400" /> Transaction Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-slate-500 font-medium">Amount</p>
                <p className="text-xl font-bold text-slate-900">{formatCurrency(payment.amount)}</p>
              </div>
              <div>
                <p className="text-sm text-slate-500 font-medium">Payment Method</p>
                <p className="text-slate-900 capitalize">{payment.paymentMethod}</p>
              </div>
              <div>
                <p className="text-sm text-slate-500 font-medium flex items-center gap-1">
                  <ShieldAlert className="w-4 h-4 text-red-400" /> Failure Reason
                </p>
                <p className="text-slate-900 font-medium capitalize">{payment.failureReason.replace(/_/g, ' ')}</p>
              </div>
              <div>
                <p className="text-sm text-slate-500 font-medium">Attempt</p>
                <p className="text-slate-900">{payment.attemptNumber}</p>
              </div>
            </div>
            
            {recoveryCase && (
              <div className="mt-6 p-4 bg-slate-50 rounded-lg border border-slate-100 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-700">AI Recovery Assessment</p>
                  <p className="text-sm text-slate-500 mt-1">Recommended Action: <span className="font-medium text-brand-600 capitalize">{recoveryCase.recommendedAction.replace(/_/g, ' ')}</span></p>
                </div>
                <div className="text-right">
                  <span className="block text-2xl font-bold text-slate-900">{Math.round(recoveryCase.recoveryProbability)}%</span>
                  <span className="text-xs text-slate-500">Probability</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><User className="w-5 h-5 text-slate-400" /> Customer</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {customer ? (
              <>
                <div>
                  <p className="text-sm text-slate-500 font-medium">Name</p>
                  <p className="text-slate-900 font-medium">{customer.name}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-500 font-medium">Email</p>
                  <p className="text-slate-900">{customer.email}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-500 font-medium">Lifetime Value</p>
                  <p className="text-slate-900">{formatCurrency(customer.lifetimeValue)}</p>
                </div>
                <Button variant="secondary" className="w-full mt-2" onClick={() => navigate(`/customers/${customer._id}`)}>
                  View Profile
                </Button>
              </>
            ) : (
              <p className="text-sm text-slate-500">Customer details not available.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Clock className="w-5 h-5 text-slate-400" /> Action History</CardTitle>
        </CardHeader>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Action</TableHead>
              <TableHead>User</TableHead>
              <TableHead>Result</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {actionLogs?.length > 0 ? actionLogs.map((log: any) => (
              <TableRow key={log._id}>
                <TableCell className="text-sm text-slate-500">{formatDate(log.createdAt)}</TableCell>
                <TableCell className="font-medium text-slate-700 capitalize">{log.actionType.replace(/_/g, ' ')}</TableCell>
                <TableCell className="text-sm">{log.performedByName}</TableCell>
                <TableCell className="text-sm text-slate-600 truncate max-w-sm" title={log.result}>{log.result}</TableCell>
              </TableRow>
            )) : (
              <TableRow>
                <TableCell colSpan={4} className="h-16 text-center text-slate-500 text-sm">No actions recorded for this payment.</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}

// Need to import User icon
import { User } from 'lucide-react';
