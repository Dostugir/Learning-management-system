/**
 * ============================================================
 * SmartLearn LMS - AdminUsers Page
 * ============================================================
 * 
 * Administrative table to manage system accounts:
 * - Filter and search by name/email
 * - Change user role (student / instructor / admin)
 * - Activate / Deactivate accounts
 * - Delete users
 * 
 * @page
 */

import React, { useState, useEffect } from 'react';
import API from '../../api/axios';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import toast from 'react-hot-toast';
import { HiOutlineSearch, HiOutlineTrash, HiOutlineCheckCircle, HiOutlineBan } from 'react-icons/hi';

const AdminUsers = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (roleFilter !== 'all') params.append('role', roleFilter);

      const { data } = await API.get(`/admin/users?${params.toString()}`);
      setUsers(data.users || []);
    } catch (err) {
      toast.error('Failed to load users.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [roleFilter]);

  const handleRoleChange = async (userId, newRole) => {
    try {
      await API.put(`/admin/users/${userId}/role`, { role: newRole });
      toast.success(`Role updated to ${newRole}`);
      fetchUsers();
    } catch (err) {
      toast.error('Failed to update role.');
    }
  };

  const handleToggleStatus = async (userId) => {
    try {
      const { data } = await API.put(`/admin/users/${userId}/toggle-status`);
      toast.success(data.message);
      fetchUsers();
    } catch (err) {
      toast.error('Failed to toggle status.');
    }
  };

  const handleTogglePermission = async (userObj, permKey) => {
    const current = userObj[permKey] !== false;
    try {
      const { data } = await API.put(`/admin/users/${userObj._id}/permissions`, {
        [permKey]: !current,
      });
      toast.success(data.message || 'Permission updated.');
      setUsers((prev) =>
        prev.map((u) => (u._id === userObj._id ? { ...u, [permKey]: !current } : u))
      );
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update permission.');
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!window.confirm('Delete this user? This action cannot be undone.')) return;
    try {
      await API.delete(`/admin/users/${userId}`);
      toast.success('User deleted.');
      fetchUsers();
    } catch (err) {
      toast.error('Failed to delete user.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-black text-gray-900">User Account Management</h1>
        <p className="text-gray-500 text-sm mt-1">
          Review, activate, and assign role-based permissions to LMS users
        </p>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm mb-8 flex flex-col sm:flex-row gap-4 items-center justify-between">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchUsers();
          }}
          className="relative w-full sm:w-96"
        >
          <HiOutlineSearch className="absolute left-3.5 top-3 w-5 h-5 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email..."
            className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500"
          />
        </form>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-3 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none bg-white w-full sm:w-auto"
        >
          <option value="all">All Roles</option>
          <option value="student">Students</option>
          <option value="instructor">Instructors</option>
          <option value="admin">Administrators</option>
        </select>
      </div>

      {/* Users Table */}
      {loading ? (
        <LoadingSpinner text="Searching accounts..." />
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
            <thead className="bg-gray-50/50 text-xs font-bold text-gray-500 uppercase">
              <tr>
                <th className="px-6 py-4">User</th>
                <th className="px-6 py-4">Email</th>
                <th className="px-6 py-4">Role</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Permissions &amp; Wallet</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {users.map((u) => (
                <tr key={u._id} className="hover:bg-gray-50/50 transition">
                  <td className="px-6 py-4 font-bold text-gray-900 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs">
                      {u.firstName?.[0]}{u.lastName?.[0]}
                    </div>
                    <span>{u.firstName} {u.lastName}</span>
                  </td>
                  <td className="px-6 py-4 text-gray-600">{u.email}</td>
                  <td className="px-6 py-4">
                    <select
                      value={u.role}
                      onChange={(e) => handleRoleChange(u._id, e.target.value)}
                      className="px-2 py-1 text-xs font-bold rounded-lg border border-gray-200 bg-white"
                    >
                      <option value="student">Student</option>
                      <option value="instructor">Instructor</option>
                      <option value="admin">Admin</option>
                    </select>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-2.5 py-1 text-xs font-bold rounded-lg uppercase ${
                      u.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                    }`}>
                      {u.isActive ? 'Active' : 'Suspended'}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    {u.role === 'instructor' ? (
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { key: 'canCreateCourse', label: 'Create Course' },
                          { key: 'canUploadModule', label: 'Upload Modules' },
                          { key: 'canReceivePayment', label: 'Receive Pay' },
                        ].map((perm) => {
                          const enabled = u[perm.key] !== false;
                          return (
                            <button
                              key={perm.key}
                              type="button"
                              onClick={() => handleTogglePermission(u, perm.key)}
                              className={`px-2 py-0.5 rounded-full text-[11px] font-bold border transition ${
                                enabled
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                  : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                              }`}
                              title={`Click to turn ${perm.label} ${enabled ? 'OFF' : 'ON'}`}
                            >
                              {perm.label}: {enabled ? 'ON' : 'OFF'}
                            </button>
                          );
                        })}
                      </div>
                    ) : u.role === 'student' ? (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800 text-xs font-mono font-bold">
                        Wallet: ${Number(u.walletBalance || 0).toFixed(2)}
                      </span>
                    ) : (
                      <span className="text-xs text-gray-400">Full Admin Access</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-right space-x-2">
                    <button
                      onClick={() => handleToggleStatus(u._id)}
                      className="p-1.5 text-gray-500 hover:text-amber-600 rounded-lg hover:bg-gray-100 transition"
                      title={u.isActive ? 'Suspend' : 'Activate'}
                    >
                      {u.isActive ? <HiOutlineBan className="w-5 h-5 text-amber-600" /> : <HiOutlineCheckCircle className="w-5 h-5 text-emerald-600" />}
                    </button>
                    <button
                      onClick={() => handleDeleteUser(u._id)}
                      className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg transition"
                      title="Delete User"
                    >
                      <HiOutlineTrash className="w-5 h-5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default AdminUsers;
