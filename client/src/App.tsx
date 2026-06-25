import { useEffect, useState } from 'react';
import { 
  CheckCircle2, 
  XCircle, 
  Clock, 
  Terminal, 
  ShieldAlert, 
  Activity,
  Search,
  Check,
  X,
  ChevronRight,
  Play,
  Key
} from 'lucide-react';

interface ApprovalRequest {
  id: string;
  agentName: string;
  action: string;
  details: Record<string, any>;
  promptLogs?: string[];
  status: 'pending' | 'approved' | 'rejected';
  signature?: string;
  createdAt: string;
  updatedAt: string;
}

export default function App() {
  const [requests, setRequests] = useState<ApprovalRequest[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedRequest, setSelectedRequest] = useState<ApprovalRequest | null>(null);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<'log' | 'playground'>('log');

  // Auth State
  const [authRequired, setAuthRequired] = useState<boolean>(false);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(true);
  const [tokenInput, setTokenInput] = useState<string>('');
  const [authError, setAuthError] = useState<string>('');

  // Playground Form State
  const [playAgentName, setPlayAgentName] = useState<string>('SupportAgent');
  const [playAction, setPlayAction] = useState<string>('Process Refund');
  const [playDetails, setPlayDetails] = useState<string>('{\n  "customer_id": "cust_87123",\n  "amount": "$80.00",\n  "reason": "Accidental double subscription purchase"\n}');
  const [playPromptLogs, setPlayPromptLogs] = useState<string>(
    "Thought: Received refund claim from cust_87123.\nThought: Querying Stripe ledger... Matches invoice #INV-9281.\nThought: Refund exceeds $50.00 automated limit. Human-in-the-loop validation required."
  );

  const getHeaders = () => {
    const token = localStorage.getItem('approve_flow_token') || '';
    return {
      'Content-Type': 'application/json',
      'x-approve-flow-token': token
    };
  };

  const checkAuth = async () => {
    try {
      const token = localStorage.getItem('approve_flow_token') || '';
      const res = await fetch('/api/auth/check', {
        headers: { 'x-approve-flow-token': token }
      });
      if (res.ok) {
        const data = await res.json();
        setAuthRequired(data.authRequired);
        setIsAuthenticated(data.valid);
      }
    } catch (err) {
      console.error('Failed to check auth status', err);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/auth/check', {
        headers: { 'x-approve-flow-token': tokenInput }
      });
      if (res.ok) {
        const data = await res.json();
        if (data.valid) {
          localStorage.setItem('approve_flow_token', tokenInput);
          setIsAuthenticated(true);
          setAuthError('');
          fetchRequests();
        } else {
          setAuthError('Invalid Gateway Token');
        }
      }
    } catch (err) {
      setAuthError('Connection failed');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('approve_flow_token');
    setIsAuthenticated(false);
    checkAuth();
  };

  const fetchRequests = async () => {
    const token = localStorage.getItem('approve_flow_token') || '';
    try {
      const res = await fetch('/api/requests', {
        headers: { 'x-approve-flow-token': token }
      });
      if (res.status === 401) {
        setIsAuthenticated(false);
        return;
      }
      if (!res.ok) throw new Error('API failed');
      const data = await res.json();
      setRequests(data);
      setLoading(false);
    } catch (err) {
      console.error('Failed to fetch requests', err);
    }
  };

  useEffect(() => {
    checkAuth();
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    fetchRequests();
    const interval = setInterval(fetchRequests, 3000);
    return () => clearInterval(interval);
  }, [isAuthenticated]);

  const handleAction = async (id: string, status: 'approved' | 'rejected') => {
    try {
      const res = await fetch(`/api/requests/${id}/action`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ status })
      });
      if (res.ok) {
        const updated = await res.json();
        setRequests(prev => prev.map(r => r.id === id ? updated : r));
        if (selectedRequest && selectedRequest.id === id) {
          setSelectedRequest(updated);
        }
      }
    } catch (err) {
      console.error('Failed to send action', err);
    }
  };

  // Submit playground mock agent
  const handlePlaygroundSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      let parsedDetails = {};
      try {
        parsedDetails = JSON.parse(playDetails);
      } catch (err) {
        alert('Invalid JSON formatting in details field');
        return;
      }

      const promptLogsArray = playPromptLogs
        .split('\n')
        .map(line => line.trim())
        .filter(line => line.length > 0);

      const res = await fetch('/api/requests', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          agentName: playAgentName,
          action: playAction,
          details: parsedDetails,
          promptLogs: promptLogsArray
        })
      });

      if (res.ok) {
        const newReq = await res.json();
        setRequests(prev => [newReq, ...prev]);
        setSelectedRequest(newReq);
        setActiveTab('log'); // switch back to log
      } else {
        alert('Failed to simulate request: Unauthorized or invalid token.');
      }
    } catch (err) {
      console.error('Failed playground submit', err);
    }
  };

  // Stats calculation
  const pendingCount = requests.filter(r => r.status === 'pending').length;
  const approvedCount = requests.filter(r => r.status === 'approved').length;
  const totalCount = requests.length;

  const filteredRequests = requests.filter(req => {
    const matchesSearch = req.agentName.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          req.action.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = filterStatus === 'all' || req.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  // Login Overlay Screen
  if (authRequired && !isAuthenticated) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--bg-color)',
        padding: '24px'
      }}>
        <form onSubmit={handleLogin} className="glass-card" style={{
          width: '100%',
          maxWidth: '400px',
          padding: '40px',
          display: 'flex',
          flexDirection: 'column',
          gap: '24px',
          textAlign: 'center',
          boxShadow: '0 20px 40px rgba(0,0,0,0.5)'
        }}>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <div style={{
              width: '60px',
              height: '60px',
              borderRadius: '16px',
              background: 'rgba(59, 130, 246, 0.1)',
              color: 'var(--primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <Key size={32} />
            </div>
          </div>
          <div>
            <h2 style={{ fontSize: '22px', fontWeight: 700, marginBottom: '6px' }}>Gateway Locked</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '13px' }}>Please input your GATEWAY_TOKEN authorization key</p>
          </div>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', textAlign: 'left' }}>
            <input 
              type="password"
              placeholder="Enter Access Token"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              style={{
                width: '100%',
                padding: '14px 16px',
                borderRadius: '8px',
                border: '1px solid var(--border-color)',
                background: 'rgba(0,0,0,0.3)',
                color: 'white',
                fontSize: '14px',
                outline: 'none',
                textAlign: 'center'
              }}
            />
            {authError && <div style={{ color: 'var(--error)', fontSize: '12px', textAlign: 'center', marginTop: '4px' }}>{authError}</div>}
          </div>

          <button 
            type="submit"
            style={{
              width: '100%',
              padding: '14px',
              borderRadius: '8px',
              border: 'none',
              background: 'var(--primary)',
              color: 'white',
              fontWeight: 600,
              fontSize: '14px',
              cursor: 'pointer'
            }}
          >
            Authenticate Gateway
          </button>
        </form>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-color)' }}>
      
      {/* Sidebar Navigation */}
      <div style={{
        width: '260px',
        borderRight: '1px solid var(--border-color)',
        background: 'rgba(15, 23, 42, 0.6)',
        backdropFilter: 'blur(20px)',
        padding: '32px 24px',
        display: 'flex',
        flexDirection: 'column',
        gap: '32px',
        zIndex: 5
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '20px', fontWeight: 800, color: 'var(--text-main)' }}>
          <Activity size={24} style={{ color: 'var(--primary)' }} />
          <span>Approve-Flow</span>
        </div>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
          <div 
            onClick={() => setActiveTab('log')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              padding: '12px 16px',
              borderRadius: '8px',
              background: activeTab === 'log' ? 'rgba(59, 130, 246, 0.1)' : 'transparent',
              color: activeTab === 'log' ? 'var(--primary)' : 'var(--text-muted)',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            <Terminal size={18} />
            <span>Gateway Log</span>
          </div>
          
          <div 
            onClick={() => setActiveTab('playground')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              padding: '12px 16px',
              borderRadius: '8px',
              background: activeTab === 'playground' ? 'rgba(59, 130, 246, 0.1)' : 'transparent',
              color: activeTab === 'playground' ? 'var(--primary)' : 'var(--text-muted)',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            <Play size={18} />
            <span>Playground Panel</span>
          </div>
        </div>

        {authRequired && (
          <button 
            onClick={handleLogout}
            style={{
              padding: '10px',
              borderRadius: '6px',
              border: '1px solid var(--border-color)',
              background: 'transparent',
              color: 'var(--text-muted)',
              fontSize: '12px',
              cursor: 'pointer'
            }}
          >
            Lock Dashboard
          </button>
        )}
      </div>

      {/* Main Content Area */}
      <div style={{ flex: 1, padding: '40px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '32px' }}>
        
        {/* Top Navbar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h1 style={{ fontSize: '28px', fontWeight: 700, letterSpacing: '-0.5px', marginBottom: '6px' }}>
              {activeTab === 'log' ? 'Control Center' : 'Agent Playground'}
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '14px' }}>
              {activeTab === 'log' ? 'Human-in-the-Loop Gateway Control Panel' : 'Simulate real-world agent requests directly from the browser'}
            </p>
          </div>
          <div className="glass-card" style={{ padding: '8px 16px', fontSize: '13px', color: 'var(--success)', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--success)', display: 'inline-block' }}></span>
            Gateway Online
          </div>
        </div>

        {/* Tab contents */}
        {activeTab === 'playground' ? (
          
          /* Playground Form Tab */
          <div className="glass-card" style={{ padding: '36px', maxWidth: '800px', alignSelf: 'start', width: '100%' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '24px' }}>Simulate AI Agent Request</h2>
            <form onSubmit={handlePlaygroundSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <label style={{ fontSize: '13px', color: 'var(--text-muted)' }}>AI Agent Name</label>
                  <input 
                    type="text" 
                    value={playAgentName} 
                    onChange={e => setPlayAgentName(e.target.value)}
                    style={{
                      padding: '12px 14px',
                      borderRadius: '6px',
                      background: 'rgba(0,0,0,0.2)',
                      border: '1px solid var(--border-color)',
                      color: 'white',
                      fontSize: '14px',
                      outline: 'none'
                    }}
                  />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <label style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Action requiring approval</label>
                  <input 
                    type="text" 
                    value={playAction} 
                    onChange={e => setPlayAction(e.target.value)}
                    style={{
                      padding: '12px 14px',
                      borderRadius: '6px',
                      background: 'rgba(0,0,0,0.2)',
                      border: '1px solid var(--border-color)',
                      color: 'white',
                      fontSize: '14px',
                      outline: 'none'
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <label style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Details Parameters (JSON)</label>
                <textarea 
                  value={playDetails} 
                  onChange={e => setPlayDetails(e.target.value)}
                  rows={5}
                  style={{
                    padding: '12px 14px',
                    borderRadius: '6px',
                    background: 'rgba(0,0,0,0.2)',
                    border: '1px solid var(--border-color)',
                    color: '#60a5fa',
                    fontSize: '13px',
                    fontFamily: 'monospace',
                    outline: 'none',
                    resize: 'vertical'
                  }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <label style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Agent Thought/Prompt Logs (One log statement per line)</label>
                <textarea 
                  value={playPromptLogs} 
                  onChange={e => setPlayPromptLogs(e.target.value)}
                  rows={4}
                  style={{
                    padding: '12px 14px',
                    borderRadius: '6px',
                    background: 'rgba(0,0,0,0.2)',
                    border: '1px solid var(--border-color)',
                    color: '#34d399',
                    fontSize: '13px',
                    fontFamily: 'monospace',
                    outline: 'none',
                    resize: 'vertical'
                  }}
                />
              </div>

              <button 
                type="submit"
                style={{
                  alignSelf: 'start',
                  padding: '14px 28px',
                  borderRadius: '6px',
                  border: 'none',
                  background: 'var(--primary)',
                  color: 'white',
                  fontWeight: 600,
                  fontSize: '14px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  marginTop: '12px'
                }}
              >
                <Play size={16} fill="white" />
                Trigger Agent Gateway Simulation
              </button>

            </form>
          </div>

        ) : (
          
          /* Log Control Center Tab */
          <>
            {/* Stats Section */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '24px' }}>
              <div className="glass-card" style={{ padding: '24px', display: 'flex', alignItems: 'center', gap: '20px' }}>
                <div style={{ padding: '12px', borderRadius: '10px', background: 'rgba(245, 158, 11, 0.1)', color: 'var(--warning)' }}>
                  <Clock size={28} />
                </div>
                <div>
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Pending Approvals</div>
                  <div style={{ fontSize: '28px', fontWeight: 700, marginTop: '4px' }}>{pendingCount}</div>
                </div>
              </div>
              <div className="glass-card" style={{ padding: '24px', display: 'flex', alignItems: 'center', gap: '20px' }}>
                <div style={{ padding: '12px', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.1)', color: 'var(--success)' }}>
                  <CheckCircle2 size={28} />
                </div>
                <div>
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Approved Actions</div>
                  <div style={{ fontSize: '28px', fontWeight: 700, marginTop: '4px' }}>{approvedCount}</div>
                </div>
              </div>
              <div className="glass-card" style={{ padding: '24px', display: 'flex', alignItems: 'center', gap: '20px' }}>
                <div style={{ padding: '12px', borderRadius: '10px', background: 'rgba(59, 130, 246, 0.1)', color: 'var(--primary)' }}>
                  <ShieldAlert size={28} />
                </div>
                <div>
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Total Requests</div>
                  <div style={{ fontSize: '28px', fontWeight: 700, marginTop: '4px' }}>{totalCount}</div>
                </div>
              </div>
            </div>

            {/* Dashboard Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: selectedRequest ? '1.2fr 1fr' : '1fr', gap: '32px', transition: 'all 0.3s ease' }}>
              
              {/* Requests Panel */}
              <div className="glass-card" style={{ padding: '28px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
                
                {/* Filter and Search controls */}
                <div style={{ display: 'flex', gap: '16px', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ position: 'relative', flex: 1, maxWidth: '400px' }}>
                    <Search size={16} style={{ position: 'absolute', left: '14px', top: '14px', color: 'var(--text-muted)' }} />
                    <input 
                      type="text" 
                      placeholder="Search by agent or action..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '12px 16px 12px 42px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color)',
                        background: 'rgba(0,0,0,0.2)',
                        color: 'white',
                        fontSize: '14px',
                        outline: 'none'
                      }}
                    />
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    {['all', 'pending', 'approved', 'rejected'].map(status => (
                      <button
                        key={status}
                        onClick={() => setFilterStatus(status)}
                        style={{
                          padding: '8px 16px',
                          borderRadius: '6px',
                          border: '1px solid var(--border-color)',
                          background: filterStatus === status ? 'var(--primary)' : 'rgba(255,255,255,0.03)',
                          color: 'white',
                          fontSize: '13px',
                          fontWeight: 500,
                          textTransform: 'capitalize'
                        }}
                      >
                        {status}
                      </button>
                    ))}
                  </div>
                </div>

                {loading ? (
                  <div style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '40px 0' }}>Loading requests...</div>
                ) : filteredRequests.length === 0 ? (
                  <div style={{ color: 'var(--text-muted)', padding: '60px 0', textAlign: 'center', fontSize: '15px' }}>
                    No matching approval requests found.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {filteredRequests.map(req => (
                      <div 
                        key={req.id} 
                        onClick={() => setSelectedRequest(req)}
                        style={{
                          padding: '20px',
                          borderRadius: '10px',
                          border: '1px solid var(--border-color)',
                          background: selectedRequest?.id === req.id ? 'rgba(255, 255, 255, 0.05)' : 'transparent',
                          cursor: 'pointer',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          transition: 'all 0.2s'
                        }}
                      >
                        <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                          <div style={{
                            width: '40px',
                            height: '40px',
                            borderRadius: '8px',
                            background: req.status === 'pending' ? 'rgba(245, 158, 11, 0.1)' : 
                                        req.status === 'approved' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                            color: req.status === 'pending' ? 'var(--warning)' : 
                                   req.status === 'approved' ? 'var(--success)' : 'var(--error)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}>
                            {req.status === 'pending' ? <Clock size={20} /> : 
                             req.status === 'approved' ? <CheckCircle2 size={20} /> : <XCircle size={20} />}
                          </div>
                          <div>
                            <div style={{ fontWeight: 600, fontSize: '15px', color: 'var(--text-main)', marginBottom: '4px' }}>{req.action}</div>
                            <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Agent: <span style={{ color: 'var(--text-main)' }}>{req.agentName}</span></div>
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <span style={{
                            fontSize: '11px',
                            padding: '4px 8px',
                            borderRadius: '4px',
                            background: req.status === 'pending' ? 'rgba(245, 158, 11, 0.1)' : 
                                        req.status === 'approved' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                            color: req.status === 'pending' ? 'var(--warning)' : 
                                   req.status === 'approved' ? 'var(--success)' : 'var(--error)',
                            textTransform: 'uppercase',
                            fontWeight: 700,
                            letterSpacing: '0.5px'
                          }}>
                            {req.status}
                          </span>
                          <ChevronRight size={16} style={{ color: 'var(--text-muted)' }} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Details Panel */}
              {selectedRequest && (
                <div className="glass-card" style={{ padding: '28px', display: 'flex', flexDirection: 'column', gap: '24px', height: 'fit-content' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h2 style={{ fontSize: '18px', fontWeight: 600 }}>Request Details</h2>
                    <button 
                      onClick={() => setSelectedRequest(null)}
                      style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '18px' }}
                    >
                      ✕
                    </button>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', fontSize: '14px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Request ID</span>
                      <code style={{ background: 'rgba(0,0,0,0.2)', padding: '4px 8px', borderRadius: '4px', alignSelf: 'start', fontSize: '12px' }}>{selectedRequest.id}</code>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <span style={{ color: 'var(--text-muted)' }}>AI Agent</span>
                      <span style={{ fontWeight: 500 }}>{selectedRequest.agentName}</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Action</span>
                      <span style={{ fontWeight: 500 }}>{selectedRequest.action}</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Triggered At</span>
                      <span style={{ fontWeight: 500 }}>{new Date(selectedRequest.createdAt).toLocaleString()}</span>
                    </div>
                  </div>

                  {selectedRequest.signature && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Security Signature (HMAC-SHA256)</span>
                      <code style={{ 
                        background: 'rgba(16, 185, 129, 0.05)', 
                        border: '1px solid rgba(16, 185, 129, 0.2)', 
                        padding: '8px 12px', 
                        borderRadius: '6px',
                        color: 'var(--success)',
                        overflowX: 'auto',
                        fontSize: '11px',
                        fontFamily: 'monospace',
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-all'
                      }}>
                        {selectedRequest.signature}
                      </code>
                    </div>
                  )}

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <span style={{ fontSize: '14px', color: 'var(--text-muted)' }}>Payload / Parameters:</span>
                    <pre style={{
                      background: 'rgba(0,0,0,0.3)',
                      padding: '16px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color)',
                      fontSize: '13px',
                      overflowX: 'auto',
                      fontFamily: 'monospace',
                      color: '#60a5fa'
                    }}>
                      {JSON.stringify(selectedRequest.details, null, 2)}
                    </pre>
                  </div>

                  {selectedRequest.promptLogs && selectedRequest.promptLogs.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <span style={{ fontSize: '14px', color: 'var(--text-muted)' }}>Agent Thought Logs:</span>
                      <div style={{
                        background: 'rgba(15, 23, 42, 0.8)',
                        padding: '14px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color)',
                        fontSize: '12px',
                        fontFamily: 'monospace',
                        color: '#34d399',
                        maxHeight: '140px',
                        overflowY: 'auto',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px'
                      }}>
                        {selectedRequest.promptLogs.map((log, i) => (
                          <div key={i} style={{ display: 'flex', gap: '8px' }}>
                            <span style={{ color: 'var(--text-muted)' }}>[{i+1}]</span>
                            <span>{log}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedRequest.status === 'pending' ? (
                    <div style={{ display: 'flex', gap: '12px', marginTop: '12px' }}>
                      <button 
                        onClick={() => handleAction(selectedRequest.id, 'approved')}
                        style={{
                          flex: 1,
                          padding: '14px',
                          borderRadius: '8px',
                          border: 'none',
                          background: 'var(--success)',
                          color: 'white',
                          fontWeight: 600,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '8px'
                        }}
                      >
                        <Check size={18} />
                        Approve
                      </button>
                      <button 
                        onClick={() => handleAction(selectedRequest.id, 'rejected')}
                        style={{
                          flex: 1,
                          padding: '14px',
                          borderRadius: '8px',
                          border: 'none',
                          background: 'var(--error)',
                          color: 'white',
                          fontWeight: 600,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '8px'
                        }}
                      >
                        <X size={18} />
                        Reject
                      </button>
                    </div>
                  ) : (
                    <div style={{
                      textAlign: 'center',
                      padding: '20px',
                      borderRadius: '8px',
                      background: 'rgba(255,255,255,0.03)',
                      border: '1px dashed var(--border-color)',
                      color: 'var(--text-muted)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      fontSize: '14px'
                    }}>
                      {selectedRequest.status === 'approved' ? <CheckCircle2 size={18} style={{ color: 'var(--success)' }} /> : <XCircle size={18} style={{ color: 'var(--error)' }} />}
                      Decision resolved as <strong style={{ color: selectedRequest.status === 'approved' ? 'var(--success)' : 'var(--error)' }}>{selectedRequest.status.toUpperCase()}</strong>
                    </div>
                  )}
                </div>
              )}

            </div>
          </>
        )}
      </div>
    </div>
  );
}
