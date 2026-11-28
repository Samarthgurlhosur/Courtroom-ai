import React, { useState, useEffect } from 'react';
import { 
  LayoutDashboard, Users, Briefcase, Gavel, FileText, 
  Award, Trophy, Database, Key, ScrollText, Settings, 
  Search, RefreshCw, CheckCircle2, XCircle, AlertTriangle, 
  ChevronLeft, ChevronRight, Eye, ShieldAlert, Edit2, 
  Ban, Power, Terminal, Shield, ArrowUpRight, Filter
} from 'lucide-react';
import { api } from '../../services/api';
import { useGameStore } from '../../store/useGameStore';
import { soundEffects } from '../audio/SoundEffects';

type AdminTab = 
  | 'overview' 
  | 'users' 
  | 'cases' 
  | 'trials' 
  | 'evidence' 
  | 'verdicts' 
  | 'xp' 
  | 'database' 
  | 'sessions' 
  | 'logs' 
  | 'settings';

export const AdminDashboard: React.FC = () => {
  const { authUser, setScreen } = useGameStore();
  const [activeTab, setActiveTab] = useState<AdminTab>(() => {
    try {
      const url = new URL(window.location.href);
      const t = url.searchParams.get('tab') as AdminTab;
      const valid: AdminTab[] = ['overview', 'users', 'cases', 'trials', 'evidence', 'verdicts', 'xp', 'database', 'sessions', 'logs', 'settings'];
      return t && valid.includes(t) ? t : 'overview';
    } catch {
      return 'overview';
    }
  });
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Overview Data
  const [metrics, setMetrics] = useState<any>(null);

  // Users Data
  const [users, setUsers] = useState<any[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('');
  const [selectedUser, setSelectedUser] = useState<any | null>(null);
  const [editRoleModalOpen, setEditRoleModalOpen] = useState(false);
  const [newRole, setNewRole] = useState('Advocate');

  // Cases Data
  const [casesList, setCasesList] = useState<any[]>([]);

  // Trials Data
  const [trialsList, setTrialsList] = useState<any[]>([]);

  // Evidence Data
  const [evidenceList, setEvidenceList] = useState<any[]>([]);

  // Verdicts Data
  const [verdictsList, setVerdictsList] = useState<any[]>([]);

  // XP Leaderboard Data
  const [xpList, setXpList] = useState<any[]>([]);

  // Database Explorer Data
  const [databases, setDatabases] = useState<any[]>([]);
  const [selectedDb, setSelectedDb] = useState('courtroom');
  const [tablesList, setTablesList] = useState<any[]>([]);
  const [selectedTable, setSelectedTable] = useState<string>('');
  const [tableData, setTableData] = useState<any>(null);
  const [tablePage, setTablePage] = useState(1);
  const [tableSearch, setTableSearch] = useState('');

  // Sessions Data
  const [sessionsList, setSessionsList] = useState<any[]>([]);

  // Logs Data
  const [logSubTab, setLogSubTab] = useState<'audit' | 'system'>('audit');
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [systemLogs, setSystemLogs] = useState<string[]>([]);

  // Settings Data
  const [settingsList, setSettingsList] = useState<any[]>([]);
  const [editingSetting, setEditingSetting] = useState<{ key: string; value: string; description: string } | null>(null);

  const showNotification = (msg: string, isError = false) => {
    if (isError) {
      setErrorMsg(msg);
      setTimeout(() => setErrorMsg(null), 4000);
    } else {
      setSuccessMsg(msg);
      setTimeout(() => setSuccessMsg(null), 3000);
    }
  };

  // 1. Initial Overview Load
  const fetchOverview = async () => {
    setIsLoading(true);
    try {
      const data = await api.getAdminDashboard();
      setMetrics(data);
    } catch (e: any) {
      showNotification(e.message || 'Failed to load metrics', true);
    } finally {
      setIsLoading(false);
    }
  };

  // 2. Fetch Users
  const fetchUsers = async () => {
    setIsLoading(true);
    try {
      const data = await api.getAdminUsers({ search: userSearch, role: userRoleFilter });
      setUsers(data.users || []);
    } catch (e: any) {
      showNotification(e.message || 'Failed to load users', true);
    } finally {
      setIsLoading(false);
    }
  };

  // 3. Fetch Cases
  const fetchCases = async () => {
    setIsLoading(true);
    try {
      const data = await api.getAdminCases();
      setCasesList(data.cases || []);
    } catch (e: any) {
      showNotification(e.message || 'Failed to load cases', true);
    } finally {
      setIsLoading(false);
    }
  };

  // 4. Fetch Trials
  const fetchTrials = async () => {
    setIsLoading(true);
    try {
      const data = await api.getAdminTrials();
      setTrialsList(data.trials || []);
    } catch (e: any) {
      showNotification(e.message || 'Failed to load trials', true);
    } finally {
      setIsLoading(false);
    }
  };

  // 5. Fetch Evidence
  const fetchEvidence = async () => {
    setIsLoading(true);
    try {
      const data = await api.getAdminEvidence();
      setEvidenceList(data.evidence || []);
    } catch (e: any) {
      showNotification(e.message || 'Failed to load evidence', true);
    } finally {
      setIsLoading(false);
    }
  };

  // 6. Fetch Verdicts
  const fetchVerdicts = async () => {
    setIsLoading(true);
    try {
      const data = await api.getAdminVerdicts();
      setVerdictsList(data.verdicts || []);
    } catch (e: any) {
      showNotification(e.message || 'Failed to load verdicts', true);
    } finally {
      setIsLoading(false);
    }
  };

  // 7. Fetch XP
  const fetchXP = async () => {
    setIsLoading(true);
    try {
      const data = await api.getAdminXP();
      setXpList(data.leaderboard || []);
    } catch (e: any) {
      showNotification(e.message || 'Failed to load leaderboard', true);
    } finally {
      setIsLoading(false);
    }
  };

  // 8. Fetch Database Explorer
  const fetchDatabases = async () => {
    try {
      const data = await api.getAdminDatabases();
      setDatabases(data.databases || []);
      if (!selectedDb && data.databases?.length > 0) {
        setSelectedDb(data.databases[0].key);
      }
    } catch (e: any) {
      showNotification(e.message || 'Failed to load databases', true);
    }
  };

  const fetchTables = async (dbKey: string) => {
    setIsLoading(true);
    try {
      const data = await api.getAdminTables(dbKey);
      setTablesList(data.tables || []);
      if (data.tables?.length > 0) {
        setSelectedTable(data.tables[0].name);
        fetchTableData(data.tables[0].name, dbKey, 1);
      } else {
        setSelectedTable('');
        setTableData(null);
      }
    } catch (e: any) {
      showNotification(e.message || 'Failed to load tables', true);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchTableData = async (table: string, dbKey: string, page: number, search = '') => {
    if (!table) return;
    setIsLoading(true);
    try {
      const data = await api.getAdminTableData(table, dbKey, page, 25, search);
      setTableData(data);
      setTablePage(page);
    } catch (e: any) {
      showNotification(e.message || 'Failed to load table data', true);
    } finally {
      setIsLoading(false);
    }
  };

  // 9. Fetch Sessions
  const fetchSessions = async () => {
    setIsLoading(true);
    try {
      const data = await api.getAdminSessions();
      setSessionsList(data.sessions || []);
    } catch (e: any) {
      showNotification(e.message || 'Failed to load sessions', true);
    } finally {
      setIsLoading(false);
    }
  };

  // 10. Fetch Logs
  const fetchLogs = async () => {
    setIsLoading(true);
    try {
      if (logSubTab === 'audit') {
        const data = await api.getAdminAuditLogs();
        setAuditLogs(data.logs || []);
      } else {
        const data = await api.getAdminSystemLogs(100);
        setSystemLogs(data.logs || []);
      }
    } catch (e: any) {
      showNotification(e.message || 'Failed to load logs', true);
    } finally {
      setIsLoading(false);
    }
  };

  // 11. Fetch Settings
  const fetchSettings = async () => {
    setIsLoading(true);
    try {
      const data = await api.getAdminSettings();
      setSettingsList(data.settings || []);
    } catch (e: any) {
      showNotification(e.message || 'Failed to load settings', true);
    } finally {
      setIsLoading(false);
    }
  };

  // Tab switch effect
  useEffect(() => {
    setErrorMsg(null);
    setSuccessMsg(null);
    switch (activeTab) {
      case 'overview':
        fetchOverview();
        break;
      case 'users':
        fetchUsers();
        break;
      case 'cases':
        fetchCases();
        break;
      case 'trials':
        fetchTrials();
        break;
      case 'evidence':
        fetchEvidence();
        break;
      case 'verdicts':
        fetchVerdicts();
        break;
      case 'xp':
        fetchXP();
        break;
      case 'database':
        fetchDatabases();
        fetchTables(selectedDb);
        break;
      case 'sessions':
        fetchSessions();
        break;
      case 'logs':
        fetchLogs();
        break;
      case 'settings':
        fetchSettings();
        break;
    }
  }, [activeTab]);

  // Tab change handler
  const handleTabChange = (tab: AdminTab) => {
    soundEffects.playClick();
    setActiveTab(tab);
  };

  // User Actions
  const handleUpdateRole = async () => {
    if (!selectedUser) return;
    try {
      await api.updateAdminUserRole(selectedUser.id, newRole);
      showNotification(`Updated role for ${selectedUser.username} to ${newRole}`);
      setEditRoleModalOpen(false);
      fetchUsers();
    } catch (e: any) {
      showNotification(e.message || 'Failed to update role', true);
    }
  };

  const handleToggleStatus = async (user: any) => {
    if (user.id === authUser?.id) {
      showNotification('Cannot deactivate your own administrator account', true);
      return;
    }
    const newStatus = user.is_active === 1 ? false : true;
    try {
      await api.updateAdminUserStatus(user.id, newStatus);
      showNotification(`User account ${newStatus ? 'activated' : 'disabled'}`);
      fetchUsers();
    } catch (e: any) {
      showNotification(e.message || 'Failed to update account status', true);
    }
  };

  const handleRevokeSessions = async (user: any) => {
    try {
      await api.revokeAdminUserSessions(user.id);
      showNotification(`All active sessions revoked for ${user.username}`);
      fetchUsers();
    } catch (e: any) {
      showNotification(e.message || 'Failed to revoke sessions', true);
    }
  };

  // Setting Save
  const handleSaveSetting = async () => {
    if (!editingSetting) return;
    try {
      await api.updateAdminSetting(editingSetting.key, editingSetting.value);
      showNotification(`Updated setting '${editingSetting.key}'`);
      setEditingSetting(null);
      fetchSettings();
    } catch (e: any) {
      showNotification(e.message || 'Failed to update setting', true);
    }
  };

  const navItems = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'users', label: 'User Accounts', icon: Users },
    { id: 'cases', label: 'Case Records', icon: Briefcase },
    { id: 'trials', label: 'Trial Sessions', icon: Gavel },
    { id: 'evidence', label: 'Evidence Vault', icon: FileText },
    { id: 'verdicts', label: 'Verdicts & Decrees', icon: Award },
    { id: 'xp', label: 'Leaderboard & XP', icon: Trophy },
    { id: 'database', label: 'Database Explorer', icon: Database },
    { id: 'sessions', label: 'Auth Sessions', icon: Key },
    { id: 'logs', label: 'Audit & Logs', icon: ScrollText },
    { id: 'settings', label: 'System Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#0A0705] text-stone-200 pt-16 flex flex-col font-sans">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-amber-950/40 via-stone-900/60 to-amber-950/40 border-b border-amber-500/20 px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-xl font-bold tracking-wide text-court-cream font-court-title">
                  NYAYA AI Control Center
                </h1>
                <span className="text-[10px] uppercase font-bold tracking-widest px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  {authUser?.role || 'Admin'}
                </span>
              </div>
              <p className="text-xs text-stone-400">
                Unified administration, SQLite database inspection, user governance, and judicial audit telemetry.
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            {successMsg && (
              <div className="flex items-center space-x-1.5 px-3 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs animate-in fade-in">
                <CheckCircle2 size={14} />
                <span>{successMsg}</span>
              </div>
            )}
            {errorMsg && (
              <div className="flex items-center space-x-1.5 px-3 py-1 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs animate-in fade-in">
                <AlertTriangle size={14} />
                <span>{errorMsg}</span>
              </div>
            )}
            <button
              onClick={() => {
                soundEffects.playClick();
                setScreen('welcome');
              }}
              className="px-3 py-1.5 rounded-lg bg-stone-800/80 hover:bg-stone-700/80 border border-stone-600/40 text-stone-300 hover:text-white text-xs font-semibold transition-all"
            >
              Exit to Courtroom
            </button>
          </div>
        </div>
      </div>

      {/* Main Layout: Sidebar Nav + Content Area */}
      <div className="max-w-7xl mx-auto w-full flex-1 flex flex-col md:flex-row px-4 md:px-6 py-6 gap-6">
        {/* Navigation Sidebar */}
        <aside className="w-full md:w-64 flex-shrink-0">
          <nav className="bg-stone-900/60 backdrop-blur-md border border-white/10 rounded-2xl p-2.5 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleTabChange(item.id as AdminTab)}
                  className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all ${
                    isActive
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-[0_0_12px_rgba(245,158,11,0.2)]'
                      : 'text-stone-400 hover:text-stone-200 hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <Icon size={16} className={isActive ? 'text-amber-400' : 'text-stone-500'} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Content Pane */}
        <main className="flex-1 min-w-0 bg-stone-900/40 backdrop-blur-md border border-white/10 rounded-2xl p-5 md:p-6 flex flex-col">
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-white/10">
                <div>
                  <h2 className="text-lg font-bold text-white flex items-center space-x-2">
                    <LayoutDashboard size={20} className="text-court-gold" />
                    <span>System Overview & Telemetry</span>
                  </h2>
                  <p className="text-xs text-stone-400">Live aggregated metrics from both SQLite databases.</p>
                </div>
                <button
                  onClick={fetchOverview}
                  disabled={isLoading}
                  className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-amber-400 border border-white/10 transition-colors"
                  title="Refresh Metrics"
                >
                  <RefreshCw size={15} className={isLoading ? 'animate-spin' : ''} />
                </button>
              </div>

              {metrics && (() => {
                const m = metrics.metrics || metrics;
                return (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="p-4 rounded-xl bg-stone-900/70 border border-amber-500/20">
                      <div className="text-xs text-stone-400 font-medium">Total Registered Users</div>
                      <div className="text-2xl font-bold text-white mt-1">{m.total_users ?? m.users?.total ?? 0}</div>
                      <div className="text-[11px] text-emerald-400 mt-1">{m.active_users ?? m.users?.active ?? 0} active accounts</div>
                    </div>

                    <div className="p-4 rounded-xl bg-stone-900/70 border border-amber-500/20">
                      <div className="text-xs text-stone-400 font-medium">Court Cases Total</div>
                      <div className="text-2xl font-bold text-white mt-1">{m.total_cases ?? m.cases?.total ?? 0}</div>
                      <div className="text-[11px] text-amber-400 mt-1">
                        {m.predefined_cases ?? m.cases?.predefined ?? 0} predefined • {m.custom_cases ?? m.cases?.custom ?? 0} custom
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-stone-900/70 border border-amber-500/20">
                      <div className="text-xs text-stone-400 font-medium">Trial Sessions</div>
                      <div className="text-2xl font-bold text-white mt-1">{m.total_trials ?? m.trials?.total ?? 0}</div>
                      <div className="text-[11px] text-blue-400 mt-1">
                        {m.completed_trials ?? m.trials?.completed ?? 0} completed • {m.pending_trials ?? m.trials?.in_progress ?? 0} in progress
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-stone-900/70 border border-amber-500/20">
                      <div className="text-xs text-stone-400 font-medium">Verdicts Rendered</div>
                      <div className="text-2xl font-bold text-white mt-1">{m.total_verdicts ?? m.verdicts?.total ?? 0}</div>
                      <div className="text-[11px] text-purple-400 mt-1">
                        {m.admitted_exhibits ?? m.evidence?.admitted_items ?? 0} exhibits admitted
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Quick Navigation Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                <div
                  onClick={() => handleTabChange('users')}
                  className="p-4 rounded-xl bg-stone-900/50 hover:bg-stone-800/60 border border-white/10 hover:border-amber-500/40 cursor-pointer transition-all group"
                >
                  <div className="flex items-center justify-between">
                    <Users className="w-5 h-5 text-amber-400" />
                    <ArrowUpRight className="w-4 h-4 text-stone-500 group-hover:text-amber-400 transition-colors" />
                  </div>
                  <h3 className="text-sm font-semibold text-white mt-3">Manage Users & Roles</h3>
                  <p className="text-xs text-stone-400 mt-1">Grant Senior Advocate or Admin status, disable accounts, revoke sessions.</p>
                </div>

                <div
                  onClick={() => handleTabChange('database')}
                  className="p-4 rounded-xl bg-stone-900/50 hover:bg-stone-800/60 border border-white/10 hover:border-amber-500/40 cursor-pointer transition-all group"
                >
                  <div className="flex items-center justify-between">
                    <Database className="w-5 h-5 text-amber-400" />
                    <ArrowUpRight className="w-4 h-4 text-stone-500 group-hover:text-amber-400 transition-colors" />
                  </div>
                  <h3 className="text-sm font-semibold text-white mt-3">Database Explorer</h3>
                  <p className="text-xs text-stone-400 mt-1">Inspect schemas, indexes, and raw tables with sensitive fields safely masked.</p>
                </div>

                <div
                  onClick={() => handleTabChange('logs')}
                  className="p-4 rounded-xl bg-stone-900/50 hover:bg-stone-800/60 border border-white/10 hover:border-amber-500/40 cursor-pointer transition-all group"
                >
                  <div className="flex items-center justify-between">
                    <ScrollText className="w-5 h-5 text-amber-400" />
                    <ArrowUpRight className="w-4 h-4 text-stone-500 group-hover:text-amber-400 transition-colors" />
                  </div>
                  <h3 className="text-sm font-semibold text-white mt-3">Security & Server Logs</h3>
                  <p className="text-xs text-stone-400 mt-1">View administrative audit trails and backend execution events in real time.</p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: USER MANAGEMENT */}
          {activeTab === 'users' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
                <div>
                  <h2 className="text-lg font-bold text-white flex items-center space-x-2">
                    <Users size={20} className="text-court-gold" />
                    <span>User Management</span>
                  </h2>
                  <p className="text-xs text-stone-400">Search users, update judicial roles, enable/disable access.</p>
                </div>

                <div className="flex items-center space-x-2">
                  <div className="relative">
                    <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-500" />
                    <input
                      type="text"
                      placeholder="Search name, username, email..."
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && fetchUsers()}
                      className="pl-8 pr-3 py-1.5 rounded-lg bg-stone-900/80 border border-white/10 text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-500/50 w-52"
                    />
                  </div>

                  <select
                    value={userRoleFilter}
                    onChange={(e) => {
                      setUserRoleFilter(e.target.value);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-stone-900/80 border border-white/10 text-xs text-stone-300 focus:outline-none focus:border-amber-500/50"
                  >
                    <option value="">All Roles</option>
                    <option value="Advocate">Advocate</option>
                    <option value="Senior Advocate">Senior Advocate</option>
                    <option value="Judge">Judge</option>
                    <option value="Admin">Admin</option>
                    <option value="Super Admin">Super Admin</option>
                  </select>

                  <button
                    onClick={fetchUsers}
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-amber-400 border border-white/10"
                    title="Search / Refresh"
                  >
                    <RefreshCw size={15} />
                  </button>
                </div>
              </div>

              {/* Users Table */}
              <div className="overflow-x-auto rounded-xl border border-white/10">
                <table className="w-full text-left text-xs text-stone-300">
                  <thead className="bg-stone-900/80 uppercase text-[10px] tracking-wider text-stone-400 border-b border-white/10">
                    <tr>
                      <th className="py-3 px-3">ID</th>
                      <th className="py-3 px-3">Name / Username</th>
                      <th className="py-3 px-3">Email</th>
                      <th className="py-3 px-3">Role</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3">Joined</th>
                      <th className="py-3 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {users.map((u) => {
                      const isSelf = u.id === authUser?.id;
                      return (
                        <tr key={u.id} className="hover:bg-white/5 transition-colors">
                          <td className="py-2.5 px-3 font-mono text-stone-400">{u.id}</td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-white">{u.full_name || u.username}</div>
                            <div className="text-[11px] text-stone-500">@{u.username}</div>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-stone-400">{u.email}</td>
                          <td className="py-2.5 px-3">
                            <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold border ${
                              u.role === 'Admin' || u.role === 'Super Admin'
                                ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                                : u.role === 'Judge'
                                ? 'bg-purple-500/20 text-purple-300 border-purple-500/30'
                                : 'bg-blue-500/20 text-blue-300 border-blue-500/30'
                            }`}>
                              {u.role}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            {u.is_active === 1 ? (
                              <span className="inline-flex items-center space-x-1 text-[11px] text-emerald-400">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                <span>Active</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center space-x-1 text-[11px] text-red-400">
                                <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
                                <span>Disabled</span>
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-stone-400 text-[11px]">
                            {new Date(u.created_at).toLocaleDateString()}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <div className="inline-flex items-center space-x-1">
                              <button
                                onClick={() => {
                                  setSelectedUser(u);
                                  setNewRole(u.role);
                                  setEditRoleModalOpen(true);
                                }}
                                disabled={isSelf}
                                className={`p-1.5 rounded bg-white/5 hover:bg-white/10 text-stone-300 transition-colors ${
                                  isSelf ? 'opacity-40 cursor-not-allowed' : ''
                                }`}
                                title={isSelf ? 'Cannot edit own role' : 'Change Role'}
                              >
                                <Edit2 size={13} />
                              </button>

                              <button
                                onClick={() => handleToggleStatus(u)}
                                disabled={isSelf}
                                className={`p-1.5 rounded transition-colors ${
                                  u.is_active === 1
                                    ? 'bg-red-500/10 hover:bg-red-500/20 text-red-400'
                                    : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400'
                                } ${isSelf ? 'opacity-40 cursor-not-allowed' : ''}`}
                                title={isSelf ? 'Cannot disable own account' : u.is_active === 1 ? 'Disable Account' : 'Enable Account'}
                              >
                                <Power size={13} />
                              </button>

                              <button
                                onClick={() => handleRevokeSessions(u)}
                                className="p-1.5 rounded bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 transition-colors"
                                title="Revoke all login sessions"
                              >
                                <Key size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Edit Role Modal */}
              {editRoleModalOpen && selectedUser && (
                <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
                  <div className="bg-stone-900 border border-amber-500/30 rounded-2xl max-w-sm w-full p-5 space-y-4">
                    <h3 className="text-base font-bold text-white">Update Judicial Role</h3>
                    <p className="text-xs text-stone-400">
                      Modifying role for <span className="font-semibold text-amber-300">@{selectedUser.username}</span>.
                    </p>

                    <div className="space-y-2">
                      <label className="text-xs text-stone-300 block">Select Role</label>
                      <select
                        value={newRole}
                        onChange={(e) => setNewRole(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-stone-950 border border-white/20 text-sm text-white focus:outline-none focus:border-amber-500"
                      >
                        <option value="Advocate">Advocate (Normal Player)</option>
                        <option value="Senior Advocate">Senior Advocate</option>
                        <option value="Judge">Judge</option>
                        <option value="Admin">Admin</option>
                        <option value="Super Admin">Super Admin</option>
                      </select>
                    </div>

                    <div className="flex items-center justify-end space-x-2 pt-2">
                      <button
                        onClick={() => setEditRoleModalOpen(false)}
                        className="px-3 py-1.5 rounded-lg bg-stone-800 text-stone-300 hover:text-white text-xs font-semibold"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleUpdateRole}
                        className="px-4 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-black font-bold text-xs"
                      >
                        Save Role
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: CASE MANAGEMENT */}
          {activeTab === 'cases' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div>
                  <h2 className="text-lg font-bold text-white flex items-center space-x-2">
                    <Briefcase size={20} className="text-court-gold" />
                    <span>Case Registry (Predefined & Custom)</span>
                  </h2>
                  <p className="text-xs text-stone-400">Global catalog of courtroom scenarios and user-generated litigation.</p>
                </div>
                <button
                  onClick={fetchCases}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-amber-400 border border-white/10"
                >
                  <RefreshCw size={15} />
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-white/10">
                <table className="w-full text-left text-xs text-stone-300">
                  <thead className="bg-stone-900/80 uppercase text-[10px] tracking-wider text-stone-400 border-b border-white/10">
                    <tr>
                      <th className="py-3 px-3">Case ID</th>
                      <th className="py-3 px-3">Title</th>
                      <th className="py-3 px-3">Domain</th>
                      <th className="py-3 px-3">Origin</th>
                      <th className="py-3 px-3">Creator / Owner</th>
                      <th className="py-3 px-3">Created</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {casesList.map((c, i) => (
                      <tr key={i} className="hover:bg-white/5 transition-colors">
                        <td className="py-2.5 px-3 font-mono text-stone-400">{c.id}</td>
                        <td className="py-2.5 px-3 font-semibold text-white">{c.title}</td>
                        <td className="py-2.5 px-3 text-stone-400">{c.domain || c.incident_type || 'Civil / Criminal'}</td>
                        <td className="py-2.5 px-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                            c.case_origin === 'predefined'
                              ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                              : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                          }`}>
                            {c.case_origin}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-stone-300">
                          {c.creator_name ? `${c.creator_name} (@${c.creator_username})` : 'System Core'}
                        </td>
                        <td className="py-2.5 px-3 text-stone-400 text-[11px]">
                          {c.created_at ? new Date(c.created_at).toLocaleDateString() : 'Initial Seed'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: TRIAL MANAGEMENT */}
          {activeTab === 'trials' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div>
                  <h2 className="text-lg font-bold text-white flex items-center space-x-2">
                    <Gavel size={20} className="text-court-gold" />
                    <span>Trial Sessions</span>
                  </h2>
                  <p className="text-xs text-stone-400">All live and historical courtroom trial sessions across advocates.</p>
                </div>
                <button
                  onClick={fetchTrials}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-amber-400 border border-white/10"
                >
                  <RefreshCw size={15} />
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-white/10">
                <table className="w-full text-left text-xs text-stone-300">
                  <thead className="bg-stone-900/80 uppercase text-[10px] tracking-wider text-stone-400 border-b border-white/10">
                    <tr>
                      <th className="py-3 px-3">Session ID</th>
                      <th className="py-3 px-3">User</th>
                      <th className="py-3 px-3">Case ID</th>
                      <th className="py-3 px-3">Side</th>
                      <th className="py-3 px-3">Difficulty</th>
                      <th className="py-3 px-3">Phase / Turn</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3">Score</th>
                      <th className="py-3 px-3">Last Updated</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {trialsList.map((t, idx) => (
                      <tr key={idx} className="hover:bg-white/5 transition-colors">
                        <td className="py-2.5 px-3 font-mono text-stone-400">{t.session_id}</td>
                        <td className="py-2.5 px-3 font-semibold text-white">
                          {t.user_name || (t.user_id ? `User #${t.user_id}` : 'Guest')}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-stone-400">{t.case_id}</td>
                        <td className="py-2.5 px-3 capitalize text-stone-300">{t.player_side}</td>
                        <td className="py-2.5 px-3 capitalize text-stone-400">{t.difficulty}</td>
                        <td className="py-2.5 px-3 text-stone-300">{t.current_phase} (Turn {t.phase_turn})</td>
                        <td className="py-2.5 px-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            t.is_finished === 1 ? 'bg-purple-500/20 text-purple-300' : 'bg-emerald-500/20 text-emerald-300'
                          }`}>
                            {t.is_finished === 1 ? 'Completed' : 'In Progress'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-bold text-amber-400">{t.player_points} pts</td>
                        <td className="py-2.5 px-3 text-stone-400 text-[11px]">
                          {t.updated_at ? new Date(t.updated_at).toLocaleString() : 'N/A'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 5: EVIDENCE RECORDS */}
          {activeTab === 'evidence' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div>
                  <h2 className="text-lg font-bold text-white flex items-center space-x-2">
                    <FileText size={20} className="text-court-gold" />
                    <span>Evidence Submission Records</span>
                  </h2>
                  <p className="text-xs text-stone-400">Admitted and excluded exhibits during live trials.</p>
                </div>
                <button
                  onClick={fetchEvidence}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-amber-400 border border-white/10"
                >
                  <RefreshCw size={15} />
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-white/10">
                <table className="w-full text-left text-xs text-stone-300">
                  <thead className="bg-stone-900/80 uppercase text-[10px] tracking-wider text-stone-400 border-b border-white/10">
                    <tr>
                      <th className="py-3 px-3">Session</th>
                      <th className="py-3 px-3">Exhibit</th>
                      <th className="py-3 px-3">Presented By</th>
                      <th className="py-3 px-3">Ruling Status</th>
                      <th className="py-3 px-3">Points</th>
                      <th className="py-3 px-3">Explanation Summary</th>
                      <th className="py-3 px-3">Submitted At</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {evidenceList.map((ev, idx) => (
                      <tr key={idx} className="hover:bg-white/5 transition-colors">
                        <td className="py-2.5 px-3 font-mono text-stone-400">{ev.session_id}</td>
                        <td className="py-2.5 px-3 font-bold text-amber-300">{ev.exhibit_id}</td>
                        <td className="py-2.5 px-3 capitalize text-stone-300">{ev.presented_by}</td>
                        <td className="py-2.5 px-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            ev.status === 'accepted' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'
                          }`}>
                            {ev.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-stone-300">{ev.points_awarded}</td>
                        <td className="py-2.5 px-3 text-stone-400 truncate max-w-xs">{ev.user_explanation}</td>
                        <td className="py-2.5 px-3 text-stone-400 text-[11px]">{new Date(ev.created_at).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 6: VERDICTS & JUDGMENTS */}
          {activeTab === 'verdicts' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div>
                  <h2 className="text-lg font-bold text-white flex items-center space-x-2">
                    <Award size={20} className="text-court-gold" />
                    <span>Judicial Verdicts & Final Decrees</span>
                  </h2>
                  <p className="text-xs text-stone-400">Archived final judicial determinations and fault split telemetry.</p>
                </div>
                <button
                  onClick={fetchVerdicts}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-amber-400 border border-white/10"
                >
                  <RefreshCw size={15} />
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-white/10">
                <table className="w-full text-left text-xs text-stone-300">
                  <thead className="bg-stone-900/80 uppercase text-[10px] tracking-wider text-stone-400 border-b border-white/10">
                    <tr>
                      <th className="py-3 px-3">Session</th>
                      <th className="py-3 px-3">Winning Side</th>
                      <th className="py-3 px-3">Standard of Proof</th>
                      <th className="py-3 px-3">Fault Split (P/D)</th>
                      <th className="py-3 px-3">Score</th>
                      <th className="py-3 px-3">Ruling Summary</th>
                      <th className="py-3 px-3">Rendered At</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {verdictsList.map((v, idx) => (
                      <tr key={idx} className="hover:bg-white/5 transition-colors">
                        <td className="py-2.5 px-3 font-mono text-stone-400">{v.session_id}</td>
                        <td className="py-2.5 px-3 uppercase font-bold text-amber-300">{v.winning_side}</td>
                        <td className="py-2.5 px-3 capitalize text-stone-300">{v.standard_of_proof?.replace('_', ' ')}</td>
                        <td className="py-2.5 px-3 font-mono text-stone-400">
                          {v.fault_split_plaintiff}% / {v.fault_split_defense}%
                        </td>
                        <td className="py-2.5 px-3 font-bold text-emerald-400">{v.score} pts</td>
                        <td className="py-2.5 px-3 text-stone-400 truncate max-w-sm">{v.ruling_summary}</td>
                        <td className="py-2.5 px-3 text-stone-400 text-[11px]">{new Date(v.created_at).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 7: XP & LEADERBOARD */}
          {activeTab === 'xp' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div>
                  <h2 className="text-lg font-bold text-white flex items-center space-x-2">
                    <Trophy size={20} className="text-court-gold" />
                    <span>Advocate Progression & Leaderboard</span>
                  </h2>
                  <p className="text-xs text-stone-400">Auditable rankings, XP accumulations, and courtroom rank titles.</p>
                </div>
                <button
                  onClick={fetchXP}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-amber-400 border border-white/10"
                >
                  <RefreshCw size={15} />
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-white/10">
                <table className="w-full text-left text-xs text-stone-300">
                  <thead className="bg-stone-900/80 uppercase text-[10px] tracking-wider text-stone-400 border-b border-white/10">
                    <tr>
                      <th className="py-3 px-3">Rank</th>
                      <th className="py-3 px-3">Advocate</th>
                      <th className="py-3 px-3">Rank Title</th>
                      <th className="py-3 px-3">Level</th>
                      <th className="py-3 px-3">Total XP</th>
                      <th className="py-3 px-3">Cases Completed</th>
                      <th className="py-3 px-3">Last Active</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {xpList.map((x, idx) => (
                      <tr key={idx} className="hover:bg-white/5 transition-colors">
                        <td className="py-2.5 px-3 font-bold text-amber-400">#{idx + 1}</td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-white">{x.full_name || x.username}</div>
                          <div className="text-[11px] text-stone-500">@{x.username}</div>
                        </td>
                        <td className="py-2.5 px-3 font-medium text-court-cream">{x.rank_title}</td>
                        <td className="py-2.5 px-3 text-stone-300">Level {x.level}</td>
                        <td className="py-2.5 px-3 font-bold text-amber-300">{x.total_xp.toLocaleString()} XP</td>
                        <td className="py-2.5 px-3 text-stone-300">{x.cases_completed}</td>
                        <td className="py-2.5 px-3 text-stone-400 text-[11px]">{new Date(x.updated_at).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 8: DATABASE EXPLORER */}
          {activeTab === 'database' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
                <div>
                  <h2 className="text-lg font-bold text-white flex items-center space-x-2">
                    <Database size={20} className="text-court-gold" />
                    <span>Read-Only Database Explorer</span>
                  </h2>
                  <p className="text-xs text-stone-400">
                    Live inspection of schema, columns, and rows across both SQLite databases.
                  </p>
                </div>

                <div className="flex items-center space-x-2">
                  <select
                    value={selectedDb}
                    onChange={(e) => {
                      const dbKey = e.target.value;
                      setSelectedDb(dbKey);
                      fetchTables(dbKey);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-stone-900 border border-amber-500/40 text-xs text-amber-300 focus:outline-none"
                  >
                    {databases.map((d) => (
                      <option key={d.key} value={d.key}>
                        {d.name} ({d.filename})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Table Selector Pills */}
              <div className="flex items-center space-x-2 overflow-x-auto pb-2 border-b border-white/5">
                {tablesList.map((t) => (
                  <button
                    key={t.name}
                    onClick={() => {
                      setSelectedTable(t.name);
                      fetchTableData(t.name, selectedDb, 1);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-all flex items-center space-x-1.5 whitespace-nowrap ${
                      selectedTable === t.name
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'bg-white/5 hover:bg-white/10 text-stone-400 border border-transparent'
                    }`}
                  >
                    <span>{t.name}</span>
                    <span className="text-[10px] text-stone-500 font-sans">({t.row_count})</span>
                  </button>
                ))}
              </div>

              {/* Read-Only Notice Banner */}
              <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center space-x-2 text-xs text-amber-400">
                <ShieldAlert size={15} />
                <span>
                  Read-Only Database Inspector — Direct mutations are blocked to protect case audit integrity. Passwords and token hashes are masked.
                </span>
              </div>

              {/* Table Schema / Columns Summary */}
              {tableData && (() => {
                const cols = (tableData.columns || []).map((c: any) => typeof c === 'string' ? { name: c, type: 'TEXT' } : c);
                const rows = tableData.records || tableData.rows || [];
                const totalCount = tableData.total_records ?? tableData.total_rows ?? 0;
                const tableName = tableData.table_name || tableData.table || selectedTable;

                return (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs text-stone-400">
                      <div>
                        Table <span className="font-mono text-amber-300 font-bold">{tableName}</span> • Showing page{' '}
                        <span className="text-white font-bold">{tableData.page}</span> of {tableData.total_pages || 1} ({totalCount} total rows)
                      </div>
                      <div className="flex items-center space-x-1">
                        <button
                          onClick={() => fetchTableData(selectedTable, selectedDb, Math.max(1, tablePage - 1))}
                          disabled={tablePage <= 1}
                          className="p-1 rounded bg-white/5 hover:bg-white/10 text-stone-300 disabled:opacity-40"
                        >
                          <ChevronLeft size={16} />
                        </button>
                        <span className="px-2 font-mono">{tablePage}</span>
                        <button
                          onClick={() => fetchTableData(selectedTable, selectedDb, Math.min(tableData.total_pages || 1, tablePage + 1))}
                          disabled={tablePage >= (tableData.total_pages || 1)}
                          className="p-1 rounded bg-white/5 hover:bg-white/10 text-stone-300 disabled:opacity-40"
                        >
                          <ChevronRight size={16} />
                        </button>
                      </div>
                    </div>

                    {/* Dynamic Table Data Grid */}
                    <div className="overflow-x-auto rounded-xl border border-white/10 max-h-[500px]">
                      <table className="w-full text-left text-xs text-stone-300">
                        <thead className="bg-stone-900/90 uppercase text-[10px] tracking-wider text-stone-400 sticky top-0 border-b border-white/10">
                          <tr>
                            {cols.map((col: any) => (
                              <th key={col.name} className="py-2.5 px-3 whitespace-nowrap">
                                <div className="font-mono text-amber-400">{col.name}</div>
                                <div className="text-[9px] text-stone-500 lowercase">{col.type || 'TEXT'}</div>
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {rows.map((row: any, rIdx: number) => (
                            <tr key={rIdx} className="hover:bg-white/5 transition-colors font-mono text-[11px]">
                              {cols.map((col: any) => {
                                const val = row[col.name];
                                const displayVal = typeof val === 'object' ? JSON.stringify(val) : String(val ?? '');
                                return (
                                  <td key={col.name} className="py-2 px-3 whitespace-nowrap max-w-xs truncate" title={displayVal}>
                                    {displayVal}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* TAB 9: AUTHENTICATION SESSIONS */}
          {activeTab === 'sessions' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div>
                  <h2 className="text-lg font-bold text-white flex items-center space-x-2">
                    <Key size={20} className="text-court-gold" />
                    <span>Active Authentication Sessions</span>
                  </h2>
                  <p className="text-xs text-stone-400">Live sessions issued by the standalone auth portal with token hashes masked.</p>
                </div>
                <button
                  onClick={fetchSessions}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-amber-400 border border-white/10"
                >
                  <RefreshCw size={15} />
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-white/10">
                <table className="w-full text-left text-xs text-stone-300">
                  <thead className="bg-stone-900/80 uppercase text-[10px] tracking-wider text-stone-400 border-b border-white/10">
                    <tr>
                      <th className="py-3 px-3">Session ID</th>
                      <th className="py-3 px-3">User</th>
                      <th className="py-3 px-3">Role</th>
                      <th className="py-3 px-3">Client IP</th>
                      <th className="py-3 px-3">User Agent</th>
                      <th className="py-3 px-3">Created</th>
                      <th className="py-3 px-3">Expires</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {sessionsList.map((s, idx) => (
                      <tr key={idx} className="hover:bg-white/5 transition-colors">
                        <td className="py-2.5 px-3 font-mono text-stone-400">{s.id}</td>
                        <td className="py-2.5 px-3 font-semibold text-white">
                          {s.full_name || s.username} (@{s.username})
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-500/20 text-blue-300">
                            {s.role}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-stone-400">{s.ip_address || '127.0.0.1'}</td>
                        <td className="py-2.5 px-3 text-stone-400 truncate max-w-xs">{s.user_agent || 'Browser'}</td>
                        <td className="py-2.5 px-3 text-stone-400 text-[11px]">{new Date(s.created_at).toLocaleString()}</td>
                        <td className="py-2.5 px-3 text-stone-400 text-[11px]">{new Date(s.expires_at).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 10: AUDIT LOGS & SYSTEM LOGS */}
          {activeTab === 'logs' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => {
                      setLogSubTab('audit');
                      fetchLogs();
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      logSubTab === 'audit'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'text-stone-400 hover:text-white'
                    }`}
                  >
                    Security Audit Trail
                  </button>
                  <button
                    onClick={() => {
                      setLogSubTab('system');
                      fetchLogs();
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      logSubTab === 'system'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'text-stone-400 hover:text-white'
                    }`}
                  >
                    Server Diagnostic Logs
                  </button>
                </div>

                <button
                  onClick={fetchLogs}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-amber-400 border border-white/10"
                >
                  <RefreshCw size={15} />
                </button>
              </div>

              {logSubTab === 'audit' ? (
                <div className="overflow-x-auto rounded-xl border border-white/10">
                  <table className="w-full text-left text-xs text-stone-300">
                    <thead className="bg-stone-900/80 uppercase text-[10px] tracking-wider text-stone-400 border-b border-white/10">
                      <tr>
                        <th className="py-3 px-3">Timestamp</th>
                        <th className="py-3 px-3">Action</th>
                        <th className="py-3 px-3">Target User</th>
                        <th className="py-3 px-3">Performed By</th>
                        <th className="py-3 px-3">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {auditLogs.map((l, idx) => (
                        <tr key={idx} className="hover:bg-white/5 transition-colors">
                          <td className="py-2.5 px-3 text-stone-400 font-mono text-[11px]">
                            {new Date(l.created_at).toLocaleString()}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-amber-300">{l.action}</td>
                          <td className="py-2.5 px-3 text-stone-300">User #{l.user_id}</td>
                          <td className="py-2.5 px-3 text-stone-400">User #{l.performed_by}</td>
                          <td className="py-2.5 px-3 font-mono text-stone-400 truncate max-w-sm">{l.details}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="bg-stone-950 border border-white/10 rounded-xl p-4 font-mono text-xs text-emerald-400/90 overflow-x-auto max-h-[500px] space-y-1">
                  {systemLogs.map((line, idx) => (
                    <div key={idx} className="whitespace-pre">
                      {line}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 11: SYSTEM SETTINGS */}
          {activeTab === 'settings' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div>
                  <h2 className="text-lg font-bold text-white flex items-center space-x-2">
                    <Settings size={20} className="text-court-gold" />
                    <span>Courtroom Engine System Settings</span>
                  </h2>
                  <p className="text-xs text-stone-400">Dynamic system parameters stored in SQLite and hot-reloaded.</p>
                </div>
                <button
                  onClick={fetchSettings}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-amber-400 border border-white/10"
                >
                  <RefreshCw size={15} />
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-white/10">
                <table className="w-full text-left text-xs text-stone-300">
                  <thead className="bg-stone-900/80 uppercase text-[10px] tracking-wider text-stone-400 border-b border-white/10">
                    <tr>
                      <th className="py-3 px-3">Setting Key</th>
                      <th className="py-3 px-3">Description</th>
                      <th className="py-3 px-3">Current Value</th>
                      <th className="py-3 px-3">Last Updated</th>
                      <th className="py-3 px-3 text-right">Edit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {settingsList.map((st) => (
                      <tr key={st.key} className="hover:bg-white/5 transition-colors">
                        <td className="py-2.5 px-3 font-mono font-bold text-amber-300">{st.key}</td>
                        <td className="py-2.5 px-3 text-stone-400">{st.description}</td>
                        <td className="py-2.5 px-3 font-mono text-white bg-white/5 px-2 py-1 rounded inline-block my-1">
                          {st.value}
                        </td>
                        <td className="py-2.5 px-3 text-stone-400 text-[11px]">{new Date(st.updated_at).toLocaleString()}</td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            onClick={() => setEditingSetting({ ...st })}
                            className="p-1.5 rounded bg-white/5 hover:bg-white/10 text-amber-400 transition-colors"
                            title="Edit Value"
                          >
                            <Edit2 size={13} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Edit Setting Modal */}
              {editingSetting && (
                <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
                  <div className="bg-stone-900 border border-amber-500/30 rounded-2xl max-w-sm w-full p-5 space-y-4">
                    <h3 className="text-base font-bold text-white">Edit System Configuration</h3>
                    <div>
                      <div className="font-mono text-xs text-amber-300 font-bold">{editingSetting.key}</div>
                      <p className="text-xs text-stone-400 mt-1">{editingSetting.description}</p>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs text-stone-300 block">Value</label>
                      <input
                        type="text"
                        value={editingSetting.value}
                        onChange={(e) => setEditingSetting({ ...editingSetting, value: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-stone-950 border border-white/20 text-sm text-white focus:outline-none focus:border-amber-500 font-mono"
                      />
                    </div>

                    <div className="flex items-center justify-end space-x-2 pt-2">
                      <button
                        onClick={() => setEditingSetting(null)}
                        className="px-3 py-1.5 rounded-lg bg-stone-800 text-stone-300 hover:text-white text-xs font-semibold"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleSaveSetting}
                        className="px-4 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-black font-bold text-xs"
                      >
                        Save Setting
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
