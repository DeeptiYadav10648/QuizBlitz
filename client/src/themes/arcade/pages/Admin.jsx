import { useCallback, useEffect, useState } from 'react';
import { Activity, RefreshCw, Search, ShieldCheck, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import { adminService } from '../../../services/adminService.js';
import { useAuth } from '../../../hooks/useAuth.js';
import Navbar from '../components/common/Navbar.jsx';
import Card from '../../../components/common/Card.jsx';
import Button from '../components/common/Button.jsx';
import Badge from '../components/common/Badge.jsx';
import Modal from '../components/common/Modal.jsx';
import Spinner from '../../../components/common/Spinner.jsx';

export default function Admin() {
  const { user: currentUser } = useAuth();
  const [metrics, setMetrics] = useState({ liveGames: 0, playersOnline: 0, asOf: null });
  const [tab, setTab] = useState('users');

  // Users state
  const [users, setUsers] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const [loadingUsers, setLoadingUsers] = useState(true);

  // Moderation state
  const [quizzes, setQuizzes] = useState([]);
  const [quizSearch, setQuizSearch] = useState('');
  const [loadingModeration, setLoadingModeration] = useState(true);
  const [moderateTarget, setModerateTarget] = useState(null);
  const [modStatus, setModStatus] = useState('APPROVED');
  const [modReason, setModReason] = useState('');

  const loadMetrics = useCallback(async () => {
    try {
      const data = await adminService.getMetrics();
      setMetrics(data);
    } catch (err) {
      toast.error(err.message || 'Failed to load live metrics');
    }
  }, []);

  const loadUsers = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const data = await adminService.listUsers({
        limit: 50,
        ...(userSearch.trim() ? { search: userSearch.trim() } : {}),
        ...(roleFilter ? { role: roleFilter } : {}),
        ...(activeFilter ? { isActive: activeFilter } : {})
      });
      setUsers(data.items || []);
    } catch (err) {
      toast.error(err.message || 'Failed to load users');
    } finally {
      setLoadingUsers(false);
    }
  }, [userSearch, roleFilter, activeFilter]);

  const loadModeration = useCallback(async () => {
    setLoadingModeration(true);
    try {
      const data = await adminService.listModeration({
        limit: 50,
        ...(quizSearch.trim() ? { search: quizSearch.trim() } : {})
      });
      setQuizzes(data.items || []);
    } catch (err) {
      toast.error(err.message || 'Failed to load moderation queue');
    } finally {
      setLoadingModeration(false);
    }
  }, [quizSearch]);

  useEffect(() => {
    loadMetrics();
  }, [loadMetrics]);

  useEffect(() => {
    const timer = setTimeout(loadUsers, 220);
    return () => clearTimeout(timer);
  }, [loadUsers]);

  useEffect(() => {
    const timer = setTimeout(loadModeration, 220);
    return () => clearTimeout(timer);
  }, [loadModeration]);

  const toggleUserActive = async target => {
    try {
      const updated = await adminService.setUserActive(target.id, !target.isActive);
      setUsers(prev => prev.map(u => (u.id === target.id ? updated : u)));
      toast.success(
        updated.isActive ? `${updated.name} reactivated` : `${updated.name} deactivated`
      );
    } catch (err) {
      toast.error(err.message || 'Could not update user status');
    }
  };

  const changeUserRole = async (target, role) => {
    if (role === target.role || !window.confirm(`Change ${target.name} to ${role}? Existing sessions will be revoked.`)) return;
    try {
      await adminService.setUserRole(target.id, role);
      await loadUsers();
      toast.success('User role updated');
    } catch (err) {
      toast.error(err.message || 'Could not update user role');
    }
  };

  const submitModeration = async e => {
    e.preventDefault();
    if (!moderateTarget) return;
    try {
      const updated = await adminService.moderateQuiz(
        moderateTarget._id,
        modStatus,
        modReason.trim()
      );
      setQuizzes(prev => prev.map(q => (q._id === moderateTarget._id ? updated : q)));
      toast.success(`Quiz marked as ${modStatus}`);
      setModerateTarget(null);
    } catch (err) {
      toast.error(err.message || 'Moderation update failed');
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <div className="workspace-heading flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-bold text-white">Admin Console</h1>
            <p className="text-sm text-slate-300">
              Monitor live games, manage user access, and moderate public quizzes.
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={loadMetrics}>
            <RefreshCw className="h-4 w-4" /> Refresh Metrics
          </Button>
        </div>

        {/* Live Metrics */}
        <div className="grid gap-4 sm:grid-cols-3">
          <Card className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Live Games
            </p>
            <p className="flex items-center gap-2 font-display text-3xl font-extrabold text-white">
              <Activity className="h-6 w-6 text-emerald-400" /> {metrics.liveGames}
            </p>
          </Card>
          <Card className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Players Online
            </p>
            <p className="flex items-center gap-2 font-display text-3xl font-extrabold text-violet-300">
              <Users className="h-6 w-6 text-violet-300" /> {metrics.playersOnline}
            </p>
          </Card>
          <Card className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Last Updated
            </p>
            <p className="font-display text-lg font-bold text-white">
              {metrics.asOf ? new Date(metrics.asOf).toLocaleTimeString() : '—'}
            </p>
          </Card>
        </div>

        {/* Tabs */}
        <div className="inline-flex gap-2 rounded-2xl border border-white/10 bg-[#0D0828] p-1.5">
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === 'users' ? 'bg-violet-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            Users ({users.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('moderation')}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === 'moderation' ? 'bg-violet-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            Public Quiz Moderation ({quizzes.length})
          </button>
        </div>

        {tab === 'users' ? (
          <div className="space-y-4">
            <Card className="grid gap-3 p-4 sm:grid-cols-12">
              <div className="relative sm:col-span-6">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search by name or email..."
                  value={userSearch}
                  onChange={e => setUserSearch(e.target.value)}
                  className="w-full rounded-xl border border-violet-400/25 bg-[#0F0A2D]/90 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-400 outline-none focus:border-violet-400"
                />
              </div>
              <select
                value={roleFilter}
                onChange={e => setRoleFilter(e.target.value)}
                className="sm:col-span-3 rounded-xl border border-violet-400/25 bg-[#0F0A2D]/90 px-3 py-2.5 text-sm text-white outline-none"
              >
                <option value="">All roles</option>
                <option value="HOST">HOST</option>
                <option value="ADMIN">ADMIN</option>
              </select>
              <select
                value={activeFilter}
                onChange={e => setActiveFilter(e.target.value)}
                className="sm:col-span-3 rounded-xl border border-violet-400/25 bg-[#0F0A2D]/90 px-3 py-2.5 text-sm text-white outline-none"
              >
                <option value="">All statuses</option>
                <option value="true">Active only</option>
                <option value="false">Deactivated only</option>
              </select>
            </Card>

            {loadingUsers ? (
              <Spinner label="Loading users..." />
            ) : (
              <Card className="overflow-x-auto p-0">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="px-5 py-3.5">Name</th>
                      <th className="px-5 py-3.5">Email</th>
                      <th className="px-5 py-3.5">Role</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {users.map(u => {
                      const isSelf = u.id === currentUser?.id;
                      return (
                        <tr key={u.id} className="hover:bg-white/5">
                          <td className="px-5 py-3.5 font-semibold text-white">{u.name}</td>
                          <td className="px-5 py-3.5 text-slate-300">{u.email}</td>
                          <td className="px-5 py-3.5">
                            <select aria-label={`Role for ${u.name}`} value={u.role} disabled={isSelf}
                              onChange={e => changeUserRole(u, e.target.value)}
                              className="rounded-lg border border-white/20 bg-slate-900 px-2 py-1 text-white disabled:opacity-60">
                              <option value="HOST">HOST</option>
                              <option value="ADMIN">ADMIN</option>
                            </select>
                          </td>
                          <td className="px-5 py-3.5">
                            <Badge tone={u.isActive ? 'emerald' : 'rose'}>
                              {u.isActive ? 'Active' : 'Disabled'}
                            </Badge>
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <Button
                              size="sm"
                              variant={u.isActive ? 'danger' : 'success'}
                              disabled={isSelf}
                              onClick={() => toggleUserActive(u)}
                            >
                              {isSelf ? 'Current Admin' : u.isActive ? 'Deactivate' : 'Activate'}
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </Card>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <Card className="p-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search public quizzes..."
                  value={quizSearch}
                  onChange={e => setQuizSearch(e.target.value)}
                  className="w-full rounded-xl border border-violet-400/25 bg-[#0F0A2D]/90 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-400 outline-none focus:border-violet-400"
                />
              </div>
            </Card>

            {loadingModeration ? (
              <Spinner label="Loading public quizzes..." />
            ) : (
              <Card className="overflow-x-auto p-0">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="px-5 py-3.5">Title</th>
                      <th className="px-5 py-3.5">Subject</th>
                      <th className="px-5 py-3.5">Moderation</th>
                      <th className="px-5 py-3.5">Reason</th>
                      <th className="px-5 py-3.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {quizzes.map(q => {
                      const status = q.moderationStatus || 'APPROVED';
                      const tone =
                        status === 'REMOVED'
                          ? 'rose'
                          : status === 'FLAGGED'
                            ? 'amber'
                            : 'emerald';
                      return (
                        <tr key={q._id} className="hover:bg-white/5">
                          <td className="px-5 py-3.5 font-semibold text-white">{q.title}</td>
                          <td className="px-5 py-3.5 text-slate-300">{q.subject || '—'}</td>
                          <td className="px-5 py-3.5">
                            <Badge tone={tone}>{status}</Badge>
                          </td>
                          <td className="px-5 py-3.5 text-xs text-slate-300">
                            {q.moderationReason || '—'}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => {
                                setModerateTarget(q);
                                setModStatus(q.moderationStatus || 'APPROVED');
                                setModReason(q.moderationReason || '');
                              }}
                            >
                              <ShieldCheck className="h-4 w-4" /> Review
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </Card>
            )}
          </div>
        )}
      </main>

      <Modal
        open={Boolean(moderateTarget)}
        onClose={() => setModerateTarget(null)}
        title={`Moderate: ${moderateTarget?.title || ''}`}
      >
        <form onSubmit={submitModeration} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-300">Status</label>
            <select
              value={modStatus}
              onChange={e => setModStatus(e.target.value)}
              className="w-full rounded-xl border border-violet-400/25 bg-[#0F0A2D] px-3 py-2.5 text-sm text-white outline-none"
            >
              <option value="APPROVED">APPROVED</option>
              <option value="FLAGGED">FLAGGED</option>
              <option value="REMOVED">REMOVED</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-300">Reason (Optional)</label>
            <textarea
              rows={3}
              maxLength={500}
              value={modReason}
              onChange={e => setModReason(e.target.value)}
              placeholder="Explain why this quiz was approved, flagged, or removed..."
              className="w-full rounded-xl border border-violet-400/25 bg-[#0F0A2D] p-3 text-sm text-white outline-none"
            />
          </div>
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setModerateTarget(null)}>
              Cancel
            </Button>
            <Button type="submit">Save Moderation</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
