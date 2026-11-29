import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';

/**
 * Custom Hook: useFetch
 * Gọi API GET với đầy đủ các trạng thái loading, data, error và hàm refetch.
 *   const { data, loading, error, refetch, setData } = useFetch('/api/users/search', { params: { q } });
 * - url = null / '' -> không gọi API (dùng khi chưa đủ dữ liệu đầu vào).
 * - Tự gắn token đăng nhập từ localStorage.
 * - Hủy request cũ bằng AbortController khi url/params đổi hoặc component unmount (tránh memory leak).
 */
export const useFetch = (url, options = {}, deps = []) => {
  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState({ key: null, data: null, error: null });

  // So sánh params / deps theo giá trị để không gọi API lặp vô hạn khi truyền object mới mỗi lần render
  const paramsKey = JSON.stringify(options.params || {});
  const depsKey = JSON.stringify(deps);
  const requestKey = url ? `${url}|${paramsKey}|${depsKey}|${reloadKey}` : null;

  useEffect(() => {
    if (!url) return undefined;

    const controller = new AbortController();
    const token = localStorage.getItem('token');

    axios
      .get(url, {
        params: JSON.parse(paramsKey),
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        signal: controller.signal
      })
      .then((res) => {
        const payload = res.data.data !== undefined ? res.data.data : res.data;
        setResult({ key: requestKey, data: payload, error: null });
      })
      .catch((err) => {
        if (axios.isCancel(err)) return;
        const message = err.response?.data?.message || err.message || 'Lỗi khi tải dữ liệu';
        setResult({ key: requestKey, data: null, error: message });
      });

    // Cleanup: hủy request khi url thay đổi hoặc component unmount
    return () => controller.abort();
  }, [url, paramsKey, requestKey]);

  // Đang tải khi request hiện tại chưa có kết quả
  const loading = Boolean(url) && result.key !== requestKey;

  const refetch = useCallback(() => setReloadKey((k) => k + 1), []);

  // Cho phép component cập nhật dữ liệu cục bộ (vd: optimistic update)
  const setData = useCallback((updater) => {
    setResult((prev) => ({
      ...prev,
      data: typeof updater === 'function' ? updater(prev.data) : updater
    }));
  }, []);

  return { data: result.data, loading, error: loading ? null : result.error, refetch, setData };
};

export default useFetch;
