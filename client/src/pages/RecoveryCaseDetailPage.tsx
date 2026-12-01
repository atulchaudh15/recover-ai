import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchApi } from '../lib/api';
import { formatCurrency, formatDate } from '../lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { ArrowLeft, Bot, CreditCard, Activity, Play, FileText, CheckCircle2 } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/Table';

export default function RecoveryCaseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [isExecuting, setIsExecuting] = useState(false);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['recovery-case', id],
    queryFn: () => fetchApi(`/recovery-cases/${id}`),
    enabled: !!id,
  });

  const handleExecute = async () => {
    if (!confirm(`Execute recommended action: ${data?.recoveryCase?.recommendedAction.replace(/_/g, ' ')}?`)) return;
    setIsExecuting(true);
    try {
      await fetchApi(`/recovery-cases/${id}/execute`, { 
        method: 'POST',
        body: JSON.stringify({
          actionType: data?.recoveryCase?.recommendedAction,
          confirmed: true 
        })
      });
      refetch();
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    } finally {
      setIsExecuting(false);
    }
  };

  if (isLoading) return <div className="p-8 text-center"><div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-brand-600"></div></div>;
  if (!data?.recoveryCase) return <div className="p-8 text-center text-slate-500">Recovery case not found</div>;

  const { recoveryCase, customer, payment, actionLogs } = data;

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
      <div className="flex items-center gap-4 mb-2">
        <Button variant="ghost" size="sm" onClick={() => navigate('/recovery-cases')} className="-ml-4 text-slate-500 hover:text-slate-900">
          <ArrowLeft className="w-4 h-4 mr-1" /> Back
        </Button>
      </div>

      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-3">
            Case {recoveryCase.caseId}
            {getStatusBadge(recoveryCase.status)}
            {getPriorityBadge(recoveryCase.priority)}
          </h1>
          <p className="text-slate-500 text-sm mt-1">Created on {formatDate(recoveryCase.createdAt)}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => navigate(`/agent?caseId=${recoveryCase._id}`)}>
            <Bot className="w-4 h-4 mr-2" /> Discuss with Agent
          </Button>
          {(recoveryCase.status === 'pending' || recoveryCase.status === 'approved') && (
            <Button onClick={handleExecute} isLoading={isExecuting} className="bg-brand-600 hover:bg-brand-700">
              <Play className="w-4 h-4 mr-2" /> Execute Recommended Action
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card className="border-t-4 border-t-amber-500 overflow-hidden">
            <div className="bg-amber-50/50 p-6 border-b border-amber-100 flex justify-between items-center">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Recovery Score</h3>
                <p className="text-sm text-slate-600">Deterministic probability assessment</p>
              </div>
              <div className="text-right flex items-center gap-4">
                <div className="text-left">
                  <span className="block text-3xl font-bold text-slate-900">{Math.round(recoveryCase.recoveryProbability)}%</span>
                  <span className={`text-sm font-semibold ${recoveryCase.confidence === 'high' ? 'text-green-600' : 'text-amber-600'}`}>{recoveryCase.confidence} confidence</span>
                </div>
              </div>
            </div>
            
            <CardContent className="p-6">
              <h4 className="font-semibold text-slate-800 mb-4">Probability Factors</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-3">
                  <h5 className="text-sm font-medium text-green-700 flex items-center gap-2">Positive Signals</h5>
                  {recoveryCase.probabilityFactors?.positive?.map((factor: string, i: number) => (
                    <div key={i} className="flex gap-2 items-start text-sm text-slate-700">
                      <CheckCircle2 className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
                      <span>{factor}</span>
                    </div>
                  ))}
                  {(!recoveryCase.probabilityFactors?.positive || recoveryCase.probabilityFactors.positive.length === 0) && (
                    <span className="text-sm text-slate-400">None identified</span>
                  )}
                </div>
                <div className="space-y-3">
                  <h5 className="text-sm font-medium text-red-700 flex items-center gap-2">Negative Signals</h5>
                  {recoveryCase.probabilityFactors?.negative?.map((factor: string, i: number) => (
                    <div key={i} className="flex gap-2 items-start text-sm text-slate-700">
                      <div className="w-1.5 h-1.5 rounded-full bg-red-400 mt-1.5 shrink-0 ml-1.5"></div>
                      <span>{factor}</span>
                    </div>
                  ))}
                   {(!recoveryCase.probabilityFactors?.negative || recoveryCase.probabilityFactors.negative.length === 0) && (
                    <span className="text-sm text-slate-400">None identified</span>
                  )}
                </div>
              </div>

              <div className="mt-6 pt-6 border-t border-slate-100">
                <h4 className="font-semibold text-slate-800 mb-3">Recommendation</h4>
                <div className="bg-brand-50 border border-brand-100 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Activity className="w-5 h-5 text-brand-600" />
                    <span className="font-bold text-brand-900 capitalize text-lg">{recoveryCase.recommendedAction.replace(/_/g, ' ')}</span>
                  </div>
                  <p className="text-brand-800 text-sm">{recoveryCase.reasoning}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><FileText className="w-5 h-5 text-slate-400" /> Audit Trail</CardTitle>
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
                    <TableCell className="font-medium text-slate-700 capitalize whitespace-nowrap">{log.actionType.replace(/_/g, ' ')}</TableCell>
                    <TableCell className="text-sm whitespace-nowrap">{log.performedByName}</TableCell>
                    <TableCell className="text-sm text-slate-600 truncate max-w-xs" title={log.result}>{log.result}</TableCell>
                  </TableRow>
                )) : (
                  <TableRow>
                    <TableCell colSpan={4} className="h-16 text-center text-slate-500 text-sm">No actions recorded yet.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><CreditCard className="w-5 h-5 text-slate-400" /> Payment Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="flex justify-between pb-3 border-b border-slate-50">
                <span className="text-slate-500">Amount</span>
                <span className="font-bold text-slate-900 text-base">{formatCurrency(payment.amount)}</span>
              </div>
              <div className="flex justify-between pb-3 border-b border-slate-50">
                <span className="text-slate-500">Method</span>
                <span className="font-medium capitalize text-slate-900">{payment.paymentMethod}</span>
              </div>
              <div className="flex justify-between pb-3 border-b border-slate-50">
                <span className="text-slate-500">Failure Reason</span>
                <span className="font-medium capitalize text-red-600 text-right max-w-[150px]">{payment.failureReason.replace(/_/g, ' ')}</span>
              </div>
              <div className="pt-2">
                <Button variant="secondary" className="w-full" onClick={() => navigate(`/payments/${payment._id}`)}>
                  View Full Transaction
                </Button>
              </div>
            </CardContent>
          </Card>
          
          {customer && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><User className="w-5 h-5 text-slate-400" /> Customer Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div>
                  <p className="text-slate-900 font-medium">{customer.name}</p>
                  <p className="text-slate-500">{customer.email}</p>
                </div>
                <div className="flex justify-between pb-3 border-b border-slate-50">
                  <span className="text-slate-500">LTV</span>
                  <span className="font-medium text-slate-900">{formatCurrency(customer.lifetimeValue)}</span>
                </div>
                <div className="flex justify-between pb-3 border-b border-slate-50">
                  <span className="text-slate-500">Success Rate</span>
                  <span className="font-medium text-slate-900">
                    {customer.totalTransactions > 0 ? Math.round((customer.successfulTransactions / customer.totalTransactions) * 100) : 0}%
                  </span>
                </div>
                <div className="pt-2">
                  <Button variant="secondary" className="w-full" onClick={() => navigate(`/customers/${customer._id}`)}>
                    View Customer Profile
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

import { User } from 'lucide-react';
