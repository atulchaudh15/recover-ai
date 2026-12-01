import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { fetchApi } from '../lib/api';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Send, User, Bot, AlertTriangle, ShieldCheck, ChevronDown, ChevronRight, Check } from 'lucide-react';
import { cn, formatCurrency } from '../lib/utils';
import { useNavigate } from 'react-router-dom';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  runId?: string;
}

interface ToolCall {
  name: string;
  args: any;
  result?: any;
  status: 'pending' | 'success' | 'error';
}

interface AgentRun {
  _id: string;
  status: string;
  toolCalls: ToolCall[];
  reasoningSummary?: string;
  pendingAction?: {
    actionType: string;
    recoveryCaseId: string;
    message: string;
  };
}

export default function AgentPage() {
  const [messages, setMessages] = useState<Message[]>([
    { role: 'assistant', content: 'Hello! I am your AI recovery assistant. I can analyze payments, calculate recovery probabilities, and recommend actions. How can I help you today?' }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [activeRun, setActiveRun] = useState<AgentRun | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, activeRun]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMsg = input.trim();
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', content: userMsg }]);
    setIsLoading(true);
    setActiveRun(null);

    try {
      // Send conversation history to the agent
      const response = await fetchApi('/agent/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: userMsg,
          conversationHistory: messages.map(m => ({ role: m.role, content: m.content })),
        }),
      });

      if (response.runId) {
        // Fetch the detailed run to get tool calls and reasoning
        const runDetails = await fetchApi(`/agent/runs/${response.runId}`);
        setActiveRun(runDetails);
        setMessages((prev) => [...prev, { role: 'assistant', content: response.message, runId: response.runId }]);
      } else {
        setMessages((prev) => [...prev, { role: 'assistant', content: response.message }]);
      }
    } catch (err: any) {
      setMessages((prev) => [...prev, { role: 'assistant', content: `Error: ${err.message}` }]);
    } finally {
      setIsLoading(false);
    }
  };

  const executePendingAction = async (actionType: string, recoveryCaseId: string) => {
    try {
      const response = await fetchApi(`/recovery-cases/${recoveryCaseId}/execute`, {
        method: 'POST',
        body: JSON.stringify({ actionType, confirmed: true }),
      });
      alert(`Action executed: ${response.message}`);
      setActiveRun(null);
    } catch (err: any) {
      alert(`Failed to execute: ${err.message}`);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)]">
      <div className="mb-4">
        <h1 className="text-2xl font-bold text-slate-900">AI Agent</h1>
        <p className="text-sm text-slate-500">Ask the agent to analyze payments, score recovery chances, or suggest actions.</p>
      </div>

      <Card className="flex-1 flex flex-col overflow-hidden border-slate-200">
        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {messages.map((msg, idx) => (
            <div key={idx} className={cn("flex gap-4 max-w-4xl", msg.role === 'user' ? 'ml-auto flex-row-reverse' : '')}>
              <div className={cn("w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mt-1", msg.role === 'user' ? 'bg-slate-200 text-slate-600' : 'bg-brand-100 text-brand-600')}>
                {msg.role === 'user' ? <User className="w-5 h-5" /> : <Bot className="w-5 h-5" />}
              </div>
              <div className={cn("flex flex-col gap-2", msg.role === 'user' ? 'items-end' : '')}>
                <div className={cn("px-4 py-3 rounded-2xl whitespace-pre-wrap text-sm", msg.role === 'user' ? 'bg-brand-600 text-white rounded-tr-sm' : 'bg-slate-100 text-slate-800 rounded-tl-sm')}>
                  {msg.content}
                </div>
                
                {/* Agent Run details (tools and reasoning) */}
                {msg.runId && activeRun && activeRun._id === msg.runId && (
                  <div className="mt-2 space-y-3 w-full min-w-[300px] max-w-2xl">
                    
                    {/* Tool Calls */}
                    {activeRun.toolCalls?.length > 0 && (
                      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                        <div className="bg-slate-50 px-4 py-2 border-b border-slate-100 text-xs font-semibold text-slate-500 flex items-center gap-2 uppercase tracking-wider">
                          <ShieldCheck className="w-4 h-4 text-brand-500" />
                          Tool Execution Trail
                        </div>
                        <div className="divide-y divide-slate-100">
                          {activeRun.toolCalls.map((tool, tIdx) => (
                            <ToolCallItem key={tIdx} tool={tool} />
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Reasoning Summary */}
                    {activeRun.reasoningSummary && (
                      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 shadow-sm">
                        <h4 className="text-sm font-semibold text-amber-900 mb-1 flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4" /> Agent Reasoning
                        </h4>
                        <p className="text-sm text-amber-800">{activeRun.reasoningSummary}</p>
                      </div>
                    )}

                    {/* Pending Action Confirmation */}
                    {activeRun.pendingAction && (
                      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 shadow-sm animate-pulse-slight">
                        <h4 className="text-sm font-bold text-blue-900 mb-2">Confirmation Required</h4>
                        <p className="text-sm text-blue-800 mb-4">{activeRun.pendingAction.message}</p>
                        
                        <div className="bg-white rounded-lg p-3 border border-blue-100 mb-4 flex justify-between items-center">
                          <div>
                            <span className="text-xs text-slate-500 block">Action</span>
                            <span className="font-semibold text-slate-700 capitalize">{activeRun.pendingAction.actionType.replace(/_/g, ' ')}</span>
                          </div>
                          <div>
                            <span className="text-xs text-slate-500 block">Case ID</span>
                            <span className="font-mono text-sm text-slate-600">{activeRun.pendingAction.recoveryCaseId}</span>
                          </div>
                        </div>

                        <div className="flex gap-3 justify-end">
                          <Button variant="ghost" size="sm" onClick={() => setActiveRun(null)}>
                            Dismiss
                          </Button>
                          <Button 
                            variant="primary" 
                            size="sm"
                            className="bg-blue-600 hover:bg-blue-700"
                            onClick={() => executePendingAction(activeRun.pendingAction!.actionType, activeRun.pendingAction!.recoveryCaseId)}
                          >
                            <Check className="w-4 h-4 mr-1" /> Approve & Execute
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
          {isLoading && (
            <div className="flex gap-4 max-w-3xl">
              <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-600 flex items-center justify-center flex-shrink-0 mt-1">
                <Bot className="w-5 h-5" />
              </div>
              <div className="px-4 py-3 rounded-2xl bg-slate-100 text-slate-800 rounded-tl-sm flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-slate-400 animate-bounce"></span>
                <span className="w-2 h-2 rounded-full bg-slate-400 animate-bounce" style={{ animationDelay: '150ms' }}></span>
                <span className="w-2 h-2 rounded-full bg-slate-400 animate-bounce" style={{ animationDelay: '300ms' }}></span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="p-4 bg-white border-t border-slate-100">
          <form onSubmit={handleSubmit} className="relative">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about failed payments or request an analysis..."
              className="w-full pl-4 pr-12 py-3 rounded-xl border border-slate-300 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 outline-none transition-shadow bg-slate-50"
              disabled={isLoading}
            />
            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-brand-600 text-white flex items-center justify-center disabled:opacity-50 transition-opacity hover:bg-brand-700"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
          <div className="mt-2 text-center text-xs text-slate-400 flex justify-center gap-4">
            <button className="hover:text-brand-600" onClick={() => setInput("Show me the top 3 high priority recovery cases")}>"Top 3 priority cases"</button>
            <button className="hover:text-brand-600" onClick={() => setInput("Calculate recovery probability for a recent failure")}>"Calculate probability"</button>
          </div>
        </div>
      </Card>
    </div>
  );
}

function ToolCallItem({ tool }: { tool: ToolCall }) {
  const [expanded, setExpanded] = useState(false);
  
  return (
    <div className="text-sm">
      <button 
        className="w-full flex items-center justify-between px-4 py-2 hover:bg-slate-50 transition-colors text-left"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-2">
          {expanded ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
          <span className="font-mono text-slate-700 font-medium">{tool.name}</span>
        </div>
        {tool.status === 'success' ? (
          <Badge variant="success">Success</Badge>
        ) : tool.status === 'error' ? (
          <Badge variant="danger">Error</Badge>
        ) : (
          <Badge variant="warning">Running</Badge>
        )}
      </button>
      
      {expanded && (
        <div className="px-4 py-2 bg-slate-50 border-t border-slate-100 text-xs font-mono overflow-x-auto">
          <div className="mb-2">
            <span className="text-slate-500 block mb-1">Arguments:</span>
            <pre className="text-blue-600">{JSON.stringify(tool.args, null, 2)}</pre>
          </div>
          {tool.result && (
            <div>
              <span className="text-slate-500 block mb-1">Result:</span>
              <pre className="text-green-600">{JSON.stringify(tool.result, null, 2)}</pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
