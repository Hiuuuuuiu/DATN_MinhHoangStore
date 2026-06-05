import { useState, useEffect, useCallback } from "react";

// Generic hook để fetch & paginate dữ liệu cho admin tables
export function useAdminData(fetchFn, defaultParams = {}) {
  const [data, setData] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [params, setParams] = useState({ page: 1, limit: 15, ...defaultParams });

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchFn(params);
      // API có thể trả về { products, total } hoặc { users, total } v.v.
      const listKey = Object.keys(res).find(k => Array.isArray(res[k]));
      setData(listKey ? res[listKey] : []);
      setTotal(res.total ?? 0);
      setTotalPages(res.totalPages ?? 1);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [params]);

  useEffect(() => { fetch(); }, [fetch]);

  const updateParams = (next) => setParams(prev => ({ ...prev, page: 1, ...next }));
  const setPage = (page) => setParams(prev => ({ ...prev, page }));

  return { data, total, totalPages, loading, params, updateParams, setPage, refetch: fetch };
}
