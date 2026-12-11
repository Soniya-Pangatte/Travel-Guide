import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  deleteNotification,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../services/api';
import { formatDate } from '../../utils/formatters';

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const bellRef = useRef(null);
  const navigate = useNavigate();

  function loadNotifications() {
    setLoading(true);
    getNotifications()
      .then((data) => {
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadNotifications();
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    function onOutside(event) {
      if (bellRef.current && !bellRef.current.contains(event.target)) setOpen(false);
    }
    function onKey(event) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  function toggleOpen() {
    const next = !open;
    setOpen(next);
    if (next) loadNotifications();
  }

  async function handleSelect(item) {
    if (!item.isRead) {
      markNotificationRead(item._id).catch(() => {});
      setNotifications((list) => list.map((n) => (n._id === item._id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    }
    setOpen(false);
    if (item.link) navigate(item.link);
  }

  async function handleReadAll() {
    await markAllNotificationsRead().catch(() => {});
    setNotifications((list) => list.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  }

  async function handleDelete(event, id) {
    event.stopPropagation();
    const target = notifications.find((n) => n._id === id);
    await deleteNotification(id).catch(() => {});
    setNotifications((list) => list.filter((n) => n._id !== id));
    if (target && !target.isRead) setUnreadCount((c) => Math.max(0, c - 1));
  }

  return (
    <div className="notif-menu" ref={bellRef}>
      <button
        type="button"
        className="notif-menu__trigger"
        aria-label={`Notifications${unreadCount ? ` (${unreadCount} unread)` : ''}`}
        aria-expanded={open}
        onClick={toggleOpen}
      >
        <span aria-hidden="true">🔔</span>
        {unreadCount > 0 && <span className="notif-menu__badge">{unreadCount > 9 ? '9+' : unreadCount}</span>}
      </button>

      {open && (
        <div className="notif-menu__dropdown" role="dialog" aria-label="Notifications">
          <div className="notif-menu__header">
            <strong>Notifications</strong>
            {unreadCount > 0 && (
              <button type="button" onClick={handleReadAll}>Mark all read</button>
            )}
          </div>
          {loading && !notifications.length ? (
            <p className="notif-menu__empty">Loading…</p>
          ) : !notifications.length ? (
            <p className="notif-menu__empty">You are all caught up.</p>
          ) : (
            <ul className="notif-menu__list">
              {notifications.map((item) => (
                <li key={item._id} className={item.isRead ? 'notif-item' : 'notif-item notif-item--unread'}>
                  <button type="button" className="notif-item__btn" onClick={() => handleSelect(item)}>
                    <strong>{item.title}</strong>
                    <span>{item.message}</span>
                    <small>{formatDate(item.createdAt)}</small>
                  </button>
                  <button
                    type="button"
                    className="notif-item__delete"
                    aria-label="Delete notification"
                    onClick={(e) => handleDelete(e, item._id)}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
