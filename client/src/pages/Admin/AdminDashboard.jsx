import { useCallback, useEffect, useState } from 'react';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const AdminDashboard = () => {
  const [activeTab, setActiveTab] = useState('reports');
  const [reports, setReports] = useState([]);
  const [users, setUsers] = useState([]);
  const [destinationStats, setDestinationStats] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const getToken = () => localStorage.getItem('token') || '';

  const authHeaders = () => ({
    'Content-Type': 'application/json',
    Authorization: `Bearer ${getToken()}`,
  });

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const query = statusFilter !== 'all' ? `?status=${statusFilter}` : '';
      const res = await fetch(`${API_BASE}/admin/reports${query}`, {
        headers: authHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Không thể tải danh sách báo cáo');
      setReports(data.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/admin/users`, {
        headers: authHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Không thể tải danh sách người dùng');
      setUsers(data.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadDestinationStats = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/admin/stats/destinations?limit=10`, {
        headers: authHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Không thể tải thống kê địa điểm');
      setDestinationStats(data.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'reports') {
      loadReports();
    } else if (activeTab === 'users') {
      loadUsers();
    } else if (activeTab === 'stats') {
      loadDestinationStats();
    }
  }, [activeTab, loadReports, loadUsers, loadDestinationStats]);

  const handleDismissReport = async (reportId) => {
    setFeedback('');
    setError('');
    try {
      const res = await fetch(`${API_BASE}/admin/reports/${reportId}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ status: 'dismissed' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Không thể bỏ qua báo cáo');
      setFeedback('Đã đánh dấu bỏ qua báo cáo.');
      loadReports();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteViolatingPost = async (postId, reportId) => {
    setFeedback('');
    setError('');
    try {
      const res = await fetch(`${API_BASE}/admin/posts/${postId}`, {
        method: 'DELETE',
        headers: authHeaders(),
        body: JSON.stringify({ reportId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Không thể xóa bài viết vi phạm');
      setFeedback('Đã xóa bài viết vi phạm và cập nhật báo cáo thành đã xử lý.');
      loadReports();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleToggleLockUser = async (userId, currentLocked) => {
    setFeedback('');
    setError('');
    try {
      const action = currentLocked ? 'unlock' : 'lock';
      const res = await fetch(`${API_BASE}/users/${userId}/${action}`, {
        method: 'PATCH',
        headers: authHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Không thể cập nhật trạng thái tài khoản');
      setFeedback(currentLocked ? 'Đã mở khóa tài khoản.' : 'Đã khóa tài khoản.');
      loadUsers();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-6">
      <header className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Bảng điều khiển Quản trị</h1>
          <p className="text-sm text-gray-600">
            Duyệt bài viết bị báo cáo, quản lý người dùng và xem thống kê địa điểm du lịch.
          </p>
        </div>
      </header>

      <nav className="mb-6 flex flex-wrap gap-2 border-b border-gray-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('reports')}
          className={`rounded-lg px-4 py-2 text-sm font-medium ${
            activeTab === 'reports'
              ? 'bg-blue-600 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          Duyệt bài báo cáo
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className={`rounded-lg px-4 py-2 text-sm font-medium ${
            activeTab === 'users'
              ? 'bg-blue-600 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          Quản lý người dùng
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('stats')}
          className={`rounded-lg px-4 py-2 text-sm font-medium ${
            activeTab === 'stats'
              ? 'bg-blue-600 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          Thống kê địa điểm
        </button>
      </nav>

      {feedback && (
        <div className="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-2 text-sm text-green-800">
          {feedback}
        </div>
      )}

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-800">
          {error}
        </div>
      )}

      {loading ? (
        <p className="py-8 text-center text-sm text-gray-500">Đang xử lý dữ liệu...</p>
      ) : (
        <>
          {activeTab === 'reports' && (
            <div>
              <div className="mb-4 flex items-center gap-3">
                <label htmlFor="report-status-filter" className="text-sm font-medium text-gray-700">
                  Lọc trạng thái:
                </label>
                <select
                  id="report-status-filter"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm"
                >
                  <option value="all">Tất cả</option>
                  <option value="pending">Chờ duyệt</option>
                  <option value="resolved">Đã xử lý</option>
                  <option value="dismissed">Đã bỏ qua</option>
                </select>
              </div>

              <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
                <table className="min-w-full divide-y divide-gray-200 text-sm">
                  <thead className="bg-gray-50 text-left text-xs font-semibold uppercase text-gray-600">
                    <tr>
                      <th className="px-4 py-3">Bài viết</th>
                      <th className="px-4 py-3">Người báo cáo</th>
                      <th className="px-4 py-3">Lý do</th>
                      <th className="px-4 py-3">Trạng thái</th>
                      <th className="px-4 py-3">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {reports.length === 0 ? (
                      <tr>
                        <td colSpan="5" className="px-4 py-6 text-center text-gray-500">
                          Không có báo cáo nào.
                        </td>
                      </tr>
                    ) : (
                      reports.map((report) => (
                        <tr key={report._id}>
                          <td className="px-4 py-3 font-medium text-gray-900">
                            {report.post ? report.post.title : 'Bài viết đã bị xóa'}
                          </td>
                          <td className="px-4 py-3 text-gray-700">
                            {report.reporter?.name || report.reporter?.username || 'Ẩn danh'}
                          </td>
                          <td className="px-4 py-3 text-gray-700">
                            <div>{report.reason}</div>
                            {report.description && (
                              <div className="text-xs text-gray-500">{report.description}</div>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-800">
                              {report.status}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-2">
                              {report.post && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteViolatingPost(report.post._id, report._id)}
                                  className="rounded-md bg-red-600 px-3 py-1 text-xs font-medium text-white hover:bg-red-700"
                                >
                                  Xóa bài vi phạm
                                </button>
                              )}
                              {report.status === 'pending' && (
                                <button
                                  type="button"
                                  onClick={() => handleDismissReport(report._id)}
                                  className="rounded-md bg-gray-200 px-3 py-1 text-xs font-medium text-gray-800 hover:bg-gray-300"
                                >
                                  Bỏ qua
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'users' && (
            <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
              <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead className="bg-gray-50 text-left text-xs font-semibold uppercase text-gray-600">
                  <tr>
                    <th className="px-4 py-3">Họ tên</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Vai trò</th>
                    <th className="px-4 py-3">Trạng thái</th>
                    <th className="px-4 py-3">Khóa / Mở khóa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {users.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="px-4 py-6 text-center text-gray-500">
                        Không có dữ liệu người dùng.
                      </td>
                    </tr>
                  ) : (
                    users.map((user) => (
                      <tr key={user._id}>
                        <td className="px-4 py-3 font-medium text-gray-900">{user.name}</td>
                        <td className="px-4 py-3 text-gray-700">{user.email}</td>
                        <td className="px-4 py-3 text-gray-700">{user.role}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                              user.isLocked
                                ? 'bg-red-100 text-red-800'
                                : 'bg-green-100 text-green-800'
                            }`}
                          >
                            {user.isLocked ? 'Đã khóa' : 'Hoạt động'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {user.role !== 'admin' ? (
                            <button
                              type="button"
                              onClick={() => handleToggleLockUser(user._id, Boolean(user.isLocked))}
                              className="rounded-md bg-amber-600 px-3 py-1 text-xs font-medium text-white hover:bg-amber-700"
                            >
                              {user.isLocked ? 'Mở khóa' : 'Khóa tài khoản'}
                            </button>
                          ) : (
                            <span className="text-xs text-gray-400">Admin</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'stats' && (
            <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
              <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead className="bg-gray-50 text-left text-xs font-semibold uppercase text-gray-600">
                  <tr>
                    <th className="px-4 py-3">Hạng</th>
                    <th className="px-4 py-3">Địa điểm</th>
                    <th className="px-4 py-3">Số bài viết</th>
                    <th className="px-4 py-3">Tổng lượt thích</th>
                    <th className="px-4 py-3">Chi phí TB (VNĐ)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {destinationStats.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="px-4 py-6 text-center text-gray-500">
                        Chưa có dữ liệu thống kê địa điểm.
                      </td>
                    </tr>
                  ) : (
                    destinationStats.map((item, index) => (
                      <tr key={item.location}>
                        <td className="px-4 py-3 font-semibold text-gray-900">#{index + 1}</td>
                        <td className="px-4 py-3 font-medium text-gray-900">{item.location}</td>
                        <td className="px-4 py-3 text-gray-700">{item.postCount}</td>
                        <td className="px-4 py-3 text-gray-700">{item.totalLikes}</td>
                        <td className="px-4 py-3 text-gray-700">
                          {Number(item.avgCost || 0).toLocaleString('vi-VN')}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
};

export default AdminDashboard;