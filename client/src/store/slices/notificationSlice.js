import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';

// VITE_API_URL chấp nhận cả có/không đuôi /api — chuẩn hóa thành base có /api
const API_BASE = ((import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/api\/?$/, '')) + '/api';

const getAuthHeaders = (thunkAPI) => {
  const token =
    thunkAPI.getState()?.auth?.token ||
    localStorage.getItem('token') ||
    '';
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

export const fetchNotifications = createAsyncThunk(
  'notifications/fetchNotifications',
  async ({ page = 1, limit = 20 } = {}, thunkAPI) => {
    const response = await fetch(
      `${API_BASE}/notifications?page=${page}&limit=${limit}`,
      { headers: getAuthHeaders(thunkAPI) }
    );
    const data = await response.json();
    if (!response.ok) {
      return thunkAPI.rejectWithValue(data.message || 'Không thể tải thông báo');
    }
    return data;
  }
);

export const pollUnreadCount = createAsyncThunk(
  'notifications/pollUnreadCount',
  async (_, thunkAPI) => {
    const response = await fetch(`${API_BASE}/notifications/unread-count`, {
      headers: getAuthHeaders(thunkAPI),
    });
    const data = await response.json();
    if (!response.ok) {
      return thunkAPI.rejectWithValue(data.message || 'Lỗi kiểm tra thông báo');
    }
    return data.unreadCount;
  }
);

export const markNotificationAsRead = createAsyncThunk(
  'notifications/markAsRead',
  async (id, thunkAPI) => {
    const response = await fetch(`${API_BASE}/notifications/${id}/read`, {
      method: 'PATCH',
      headers: getAuthHeaders(thunkAPI),
    });
    const data = await response.json();
    if (!response.ok) {
      return thunkAPI.rejectWithValue(data.message || 'Không thể cập nhật thông báo');
    }
    return { id, unreadCount: data.unreadCount };
  }
);

export const markAllNotificationsAsRead = createAsyncThunk(
  'notifications/markAllAsRead',
  async (_, thunkAPI) => {
    const response = await fetch(`${API_BASE}/notifications/read-all`, {
      method: 'PATCH',
      headers: getAuthHeaders(thunkAPI),
    });
    const data = await response.json();
    if (!response.ok) {
      return thunkAPI.rejectWithValue(data.message || 'Không thể đánh dấu tất cả đã đọc');
    }
    return true;
  }
);

const initialState = {
  items: [],
  unreadCount: 0,
  loading: false,
  error: null,
};

const notificationSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    addRealtimeNotification: (state, action) => {
      const incoming = action.payload;
      if (!incoming || !incoming._id) return;
      const exists = state.items.some((item) => item._id === incoming._id);
      if (exists) return;
      state.items = [incoming, ...state.items];
      if (!incoming.isRead) {
        state.unreadCount += 1;
      }
    },
    clearNotificationError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchNotifications.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchNotifications.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload.data || [];
        state.unreadCount = action.payload.unreadCount ?? 0;
      })
      .addCase(fetchNotifications.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || 'Đã xảy ra lỗi';
      })
      .addCase(pollUnreadCount.fulfilled, (state, action) => {
        if (typeof action.payload === 'number') {
          state.unreadCount = action.payload;
        }
      })
      .addCase(markNotificationAsRead.fulfilled, (state, action) => {
        const { id, unreadCount } = action.payload;
        state.items = state.items.map((item) =>
          item._id === id ? { ...item, isRead: true } : item
        );
        if (typeof unreadCount === 'number') {
          state.unreadCount = unreadCount;
        }
      })
      .addCase(markAllNotificationsAsRead.fulfilled, (state) => {
        state.items = state.items.map((item) => ({ ...item, isRead: true }));
        state.unreadCount = 0;
      });
  },
});

export const { addRealtimeNotification, clearNotificationError } =
  notificationSlice.actions;

export default notificationSlice.reducer;