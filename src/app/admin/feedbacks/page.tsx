'use client';

import React, { useEffect, useState } from 'react';
import { getFeedbacks, deleteFeedback, FeedbackSubmission } from '@/lib/firestore';
import {
  FiSearch, FiTrash2, FiInbox, FiPhone, FiMail,
  FiMessageSquare, FiInfo
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import styles from './page.module.css';

const TYPE_LABELS: Record<string, { label: string; icon: string }> = {
  suggestion: { label: 'Öneri 💡', icon: '💡' },
  request: { label: 'İstek 🎯', icon: '🎯' },
  complaint: { label: 'Şikayet ⚠️', icon: '⚠️' },
  general: { label: 'Genel 💬', icon: '💬' },
};

export default function AdminFeedbacksPage() {
  const [feedbacks, setFeedbacks] = useState<FeedbackSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'suggestion' | 'request' | 'complaint' | 'general'>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchFeedbacks();
  }, []);

  const fetchFeedbacks = async () => {
    try {
      setLoading(true);
      const data = await getFeedbacks();
      setFeedbacks(data);
    } catch (err) {
      console.error(err);
      toast.error('Geri bildirimler yüklenirken bir hata oluştu.');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDeleteId) return;
    try {
      setDeleting(true);
      await deleteFeedback(confirmDeleteId);
      setFeedbacks(prev => prev.filter(f => f.id !== confirmDeleteId));
      toast.success('Geri bildirim başarıyla silindi.');
      setConfirmDeleteId(null);
    } catch (err) {
      console.error(err);
      toast.error('Geri bildirim silinirken bir hata oluştu.');
    } finally {
      setDeleting(false);
    }
  };

  const formatDate = (ts: any) => {
    if (!ts) return '';
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    return d.toLocaleString('tr-TR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const isEmail = (str: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str);
  };

  // Filter logic
  const filtered = feedbacks.filter(item => {
    // Tab filter
    if (activeTab !== 'all' && item.type !== activeTab) return false;
    
    // Search filter
    if (!search) return true;
    const searchLower = search.toLowerCase();
    return (
      item.name?.toLowerCase().includes(searchLower) ||
      item.contact?.toLowerCase().includes(searchLower) ||
      item.message?.toLowerCase().includes(searchLower)
    );
  });

  // Calculate counts for badges
  const getCount = (type: 'all' | 'suggestion' | 'request' | 'complaint' | 'general') => {
    if (type === 'all') return feedbacks.length;
    return feedbacks.filter(f => f.type === type).length;
  };

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.pageTitle}>Geri Bildirimler</h1>
          <p className="text-muted">Müşterilerden gelen öneri, istek ve şikayetler</p>
        </div>
        <span className={styles.count}>{feedbacks.length} geri bildirim</span>
      </div>

      <div className={styles.controls}>
        {/* Tabs */}
        <div className={styles.tabs}>
          <button
            className={`${styles.tab} ${activeTab === 'all' ? styles.active : ''}`}
            onClick={() => setActiveTab('all')}
          >
            Hepsi <span className={styles.tabCount}>{getCount('all')}</span>
          </button>
          <button
            className={`${styles.tab} ${activeTab === 'suggestion' ? styles.active : ''}`}
            onClick={() => setActiveTab('suggestion')}
          >
            Öneri <span className={styles.tabCount}>{getCount('suggestion')}</span>
          </button>
          <button
            className={`${styles.tab} ${activeTab === 'request' ? styles.active : ''}`}
            onClick={() => setActiveTab('request')}
          >
            İstek <span className={styles.tabCount}>{getCount('request')}</span>
          </button>
          <button
            className={`${styles.tab} ${activeTab === 'complaint' ? styles.active : ''}`}
            onClick={() => setActiveTab('complaint')}
          >
            Şikayet <span className={styles.tabCount}>{getCount('complaint')}</span>
          </button>
          <button
            className={`${styles.tab} ${activeTab === 'general' ? styles.active : ''}`}
            onClick={() => setActiveTab('general')}
          >
            Genel <span className={styles.tabCount}>{getCount('general')}</span>
          </button>
        </div>

        {/* Search */}
        <div className={styles.searchBar}>
          <FiSearch />
          <input
            type="text"
            placeholder="Ara (isim, iletişim, mesaj)..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className={styles.searchInput}
            id="feedbacks-search"
          />
        </div>
      </div>

      {loading ? (
        <div className={styles.loading}>
          <span className="spinner" style={{ width: 24, height: 24, borderWidth: 3 }} />
          <p style={{ marginTop: 12, color: 'var(--text-muted)' }}>Geri bildirimler yükleniyor...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className={styles.emptyState}>
          <FiInbox className={styles.emptyIcon} />
          <h3 className={styles.emptyTitle}>Geri Bildirim Bulunamadı</h3>
          <p className={styles.emptyText}>
            {search ? 'Arama kriterlerinize uyan geri bildirim bulunmuyor.' : 'Henüz bu kategoride gönderilmiş bir geri bildirim bulunmuyor.'}
          </p>
        </div>
      ) : (
        <div className={styles.feedbacksList}>
          {filtered.map(item => (
            <div key={item.id} className={`${styles.card} ${styles[item.type]}`}>
              <div className={styles.cardHeader}>
                <div className={styles.senderInfo}>
                  <div className={styles.senderName}>{item.name}</div>
                  <div className={styles.metaRow}>
                    <span className={`${styles.badge} ${styles[item.type]}`}>
                      {TYPE_LABELS[item.type]?.label || item.type}
                    </span>
                    <span className={styles.date}>{formatDate(item.createdAt)}</span>
                    {item.contact && (
                      <a
                        href={isEmail(item.contact) ? `mailto:${item.contact}` : `tel:${item.contact}`}
                        className={styles.contactLink}
                        title={item.contact}
                      >
                        {isEmail(item.contact) ? <FiMail /> : <FiPhone />}
                        {item.contact}
                      </a>
                    )}
                  </div>
                </div>

                <button
                  className={styles.deleteBtn}
                  onClick={() => setConfirmDeleteId(item.id || null)}
                  title="Geri bildirimi sil"
                  id={`delete-feedback-${item.id}`}
                >
                  <FiTrash2 size={16} />
                </button>
              </div>

              <div className={styles.messageBox}>
                {item.message}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDeleteId && (
        <div className={styles.modalOverlay}>
          <div className={styles.modal}>
            <h3 className={styles.modalTitle}>Geri Bildirimi Sil</h3>
            <p className={styles.modalText}>
              Bu geri bildirimi silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.
            </p>
            <div className={styles.modalActions}>
              <button
                className={styles.cancelBtn}
                onClick={() => setConfirmDeleteId(null)}
                disabled={deleting}
              >
                Vazgeç
              </button>
              <button
                className={styles.confirmBtn}
                onClick={handleDelete}
                disabled={deleting}
                id="confirm-delete-feedback"
              >
                {deleting ? 'Siliniyor...' : 'Evet, Sil'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
