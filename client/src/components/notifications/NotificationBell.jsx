import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  fetchNotifications,
  pollUnreadCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  addRealtimeNotification,
} from '../../store/slices/notificationSlice';
import socket from '../../socket/socketClient';

const POLL_INTERVAL_MS = 30000;

const NotificationBell = () => {
  const dispatch = useDispatch();
  const { items, unreadCount, loading } = useSelector((state) => state.notifications);
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    dispatch(pollUnreadCount());

    const intervalId = setInterval(() => {
      dispatch(pollUnreadCount());
    }, POLL_INTERVAL_MS);

    return () => {
      clearInterval(intervalId);
    };
  }, [dispatch]);

  // Real-time: nhận thông báo tức thì qua Socket.IO (polling 30s chỉ là dự phòng)
  useEffect(() => {
    const handleNewNotification = (payload) => {
      if (payload) dispatch(addRealtimeNotification(payload));
    };

    socket.on('new_notification', handleNewNotification);
    return () => {
      socket.off('new_notification', handleNewNotification);
    };
  }, [dispatch]);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, []);

  const handleToggleDropdown = () => {
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);
    if (nextOpen) {
      dispatch(fetchNotifications({ page: 1, limit: 15 }));
    }
  };

  const handleItemClick = (item) => {
    if (!item.isRead) {
      dispatch(markNotificationAsRead(item._id));
    }
  };

  const handleMarkAll = () => {
    dispatch(markAllNotificationsAsRead());
  };

  return (
    <div ref={containerRef} className="relative inline-block text-left">
      <button
        type="button"
        onClick={handleToggleDropdown}
        aria-label="Thông báo"
        className="relative flex items-center justify-center rounded-full p-2 text-gray-700 hover:bg-gray-100 focus:outline-none"
      >
        <span className="text-xl leading-none">🔔</span>
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 inline-flex min-h-[20px] min-w-[20px] items-center justify-center rounded-full bg-red-600 px-1 text-xs font-semibold text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 z-50 mt-2 w-80 sm:w-96 rounded-xl border border-gray-200 bg-white shadow-lg">
          <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
            <h3 className="text-sm font-semibold text-gray-900">Thông báo</h3>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAll}
                className="text-xs font-medium text-blue-600 hover:underline"
              >
                Đánh dấu tất cả đã đọc
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-gray-100">
            {loading && items.length === 0 ? (
              <p className="p-4 text-center text-sm text-gray-500">Đang tải thông báo...</p>
            ) : items.length === 0 ? (
              <p className="p-4 text-center text-sm text-gray-500">Chưa có thông báo nào.</p>
            ) : (
              items.map((item) => (
                <button
                  key={item._id}
                  type="button"
                  onClick={() => handleItemClick(item)}
                  className={`flex w-full flex-col items-start gap-1 px-4 py-3 text-left transition hover:bg-gray-50 ${
                    item.isRead ? 'bg-white' : 'bg-blue-50/60'
                  }`}
                >
                  <p className="text-sm text-gray-800">{item.message}</p>
                  <span className="text-xs text-gray-400">
                    {new Date(item.createdAt).toLocaleString('vi-VN')}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;