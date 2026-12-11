import { useState, useEffect, useRef, useCallback } from 'react';
import { Bell, X, RefreshCw, Plus, Edit, Trash2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';

export interface ChangeNotification {
  id: string;
  table_name: string;
  action: 'insert' | 'update' | 'delete';
  summary: string;
  actor_id: string | null;
  created_at: string;
}

interface RawRow {
  id: string;
  table_name: string;
  action: string;
  summary: string;
  actor_id: string | null;
  created_at: string;
}

const TABLE_LABELS: Record<string, string> = {
  bookings: 'حجز',
  apartments: 'شقة',
  locations: 'منطقة',
  cleaning_logs: 'تنظيف',
  technicians: 'فني',
};

const ACTION_LABELS: Record<string, string> = {
  insert: 'إضافة',
  update: 'تعديل',
  delete: 'حذف',
};

function labelOf(r: RawRow): string {
  const what = TABLE_LABELS[r.table_name] ?? r.table_name;
  const act = ACTION_LABELS[r.action] ?? r.action;
  return `${act} ${what}: ${r.summary}`;
}

/** Tracks change notifications for the whole team, excluding my own actions. */
export function useChangeNotifications() {
  const { profile } = useAuth();
  const [items, setItems] = useState<ChangeNotification[]>([]);
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const seenRef = useRef<Set<string>>(new Set());

  // initial load: fetch the latest 30 and mark them seen (no unread flood on login)
  useEffect(() => {
    if (!profile) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from('change_notifications')
        .select('*')
        .neq('actor_id', profile.id)
        .order('created_at', { ascending: false })
        .limit(30);
      if (cancelled) return;
      const rows = (data as RawRow[]) ?? [];
      rows.forEach((r) => seenRef.current.add(r.id));
      setItems(rows.map((r) => ({ ...r, action: r.action as ChangeNotification['action'] })));
    })();
    return () => { cancelled = true; };
  }, [profile?.id]);

  // realtime: only count rows arriving after initial load
  useEffect(() => {
    if (!profile) return;
    const channel = supabase
      .channel('change-notifications')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'change_notifications' },
        (payload) => {
          const row = payload.new as RawRow;
          if (row.actor_id === profile.id) return; // skip my own changes
          if (seenRef.current.has(row.id)) return;
          seenRef.current.add(row.id);
          setItems((cur) => [{ ...row, action: row.action as ChangeNotification['action'] }, ...cur].slice(0, 50));
          setUnread((u) => u + 1);
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile?.id]);

  const markAllRead = useCallback(() => setUnread(0), []);

  const clearAll = useCallback(async () => {
    setItems([]);
    setUnread(0);
  }, []);

  return { items, open, setOpen, unread, markAllRead, clearAll };
}

export function ChangeNotificationsBellButton({ notifs }: { notifs: ReturnType<typeof useChangeNotifications> }) {
  return (
    <div className="relative">
      <button
        onClick={() => { notifs.setOpen((v: boolean) => !v); notifs.markAllRead(); }}
        className="relative flex items-center gap-0.5 px-2 py-1.5 rounded-xl transition-all text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 sm:px-3"
        title="إشعارات التغييرات"
        aria-label="إشعارات التغييرات"
      >
        <span className="relative">
          <Bell size={22} />
          {notifs.unread > 0 && (
            <span className="absolute -top-1.5 -left-1.5 min-w-4 h-4 px-1 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center leading-none animate-pulse">
              {notifs.unread > 99 ? '99+' : notifs.unread}
            </span>
          )}
        </span>
      </button>

      {notifs.open && (
        <ChangeNotifications notifs={notifs} />
      )}
    </div>
  );
}

function ChangeNotifications({ notifs }: { notifs: ReturnType<typeof useChangeNotifications> }) {
  const { profile } = useAuth();
  return (
    <>
      <div className="fixed inset-0 z-[55]" onClick={() => notifs.setOpen(false)} />
      <div className="fixed top-16 sm:top-14 right-2 sm:right-auto sm:left-4 z-[56] w-[calc(100vw-1rem)] sm:w-96 max-h-[70vh] flex flex-col bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-fade-in">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2">
            <Bell size={16} className="text-sky-600" />
            <span className="text-sm font-bold text-slate-900 dark:text-slate-100">إشعارات التغييرات</span>
          </div>
          <div className="flex items-center gap-1">
            {notifs.items.length > 0 && (
              <button
                onClick={notifs.clearAll}
                className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                title="مسح الكل"
                aria-label="مسح الكل"
              >
                <Trash2 size={15} />
              </button>
            )}
            <button
              onClick={() => notifs.setOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="إغلاق"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
          {notifs.items.length === 0 && (
            <p className="text-center text-xs text-slate-400 py-8">لا توجد إشعارات — ستظهر هنا عند حدوث أي تغيير من فريقك</p>
          )}
          {notifs.items.map((n) => {
            const Icon = n.action === 'insert' ? Plus : n.action === 'delete' ? Trash2 : Edit;
            const iconColor = n.action === 'insert'
              ? 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40'
              : n.action === 'delete'
                ? 'text-red-500 bg-red-50 dark:bg-red-950/40'
                : 'text-sky-600 bg-sky-50 dark:bg-sky-950/40';
            return (
              <div key={n.id} className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors">
                <span className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${iconColor}`}>
                  <Icon size={14} />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">{n.summary}</p>
                  <p className="text-[10px] text-slate-400" dir="ltr">
                    {new Date(n.created_at).toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800 flex items-center gap-1.5 text-[10px] text-slate-400 shrink-0">
          <RefreshCw size={10} />
          <span>تحديث فوري — لا تظهر تغييراتك الخاصة هنا</span>
          {profile && <span className="mr-auto truncate" dir="ltr">{profile.email}</span>}
        </div>
      </div>
    </>
  );
}
