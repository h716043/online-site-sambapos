'use client';

import React, { useEffect, useState } from 'react';
import { getAllReviews, deleteReview, getMenuItems, Review } from '@/lib/firestore';
import { FiSearch, FiTrash2, FiInbox } from 'react-icons/fi';
import toast from 'react-hot-toast';
import styles from './page.module.css';

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [menuItems, setMenuItems] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [ratingFilter, setRatingFilter] = useState<string>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [reviewsData, itemsData] = await Promise.all([
        getAllReviews(),
        getMenuItems(),
      ]);
      setReviews(reviewsData);

      // Create item mapping ID -> Name
      const itemMap: Record<string, string> = {};
      itemsData.forEach(item => {
        if (item.id) itemMap[item.id] = item.name;
      });
      setMenuItems(itemMap);
    } catch (err) {
      console.error(err);
      toast.error('Veriler yüklenirken bir hata oluştu.');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDeleteId) return;
    try {
      setDeleting(true);
      await deleteReview(confirmDeleteId);
      setReviews(prev => prev.filter(r => r.id !== confirmDeleteId));
      toast.success('Yorum başarıyla silindi.');
      setConfirmDeleteId(null);
    } catch (err) {
      console.error(err);
      toast.error('Yorum silinirken bir hata oluştu.');
    } finally {
      setDeleting(false);
    }
  };

  const formatDate = (ts: any) => {
    if (!ts) return '';
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    return d.toLocaleDateString('tr-TR', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const filtered = reviews.filter(r => {
    // Rating filter
    if (ratingFilter !== 'all' && r.rating.toString() !== ratingFilter) return false;

    // Search filter
    if (!search) return true;
    const searchLower = search.toLowerCase();
    const itemName = menuItems[r.menuItemId]?.toLowerCase() || '';
    return (
      r.userName.toLowerCase().includes(searchLower) ||
      r.comment.toLowerCase().includes(searchLower) ||
      itemName.includes(searchLower)
    );
  });

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.pageTitle}>Yorum & Değerlendirme Yönetimi</h1>
          <p className="text-muted">Müşterilerden gelen ürün değerlendirmeleri ve yorumları</p>
        </div>
        <span className={styles.count}>{reviews.length} değerlendirme</span>
      </div>

      <div className={styles.controls}>
        {/* Rating Select Filter */}
        <div className={styles.filterGroup}>
          <select
            value={ratingFilter}
            onChange={e => setRatingFilter(e.target.value)}
            className={`form-input ${styles.filterSelect}`}
            id="reviews-filter-rating"
            style={{ 
              width: 200, 
              background: 'var(--bg-input)', 
              border: '1.5px solid var(--border)', 
              color: 'var(--text-primary)', 
              borderRadius: 'var(--radius-md)', 
              padding: '10px 14px' 
            }}
          >
            <option value="all">⭐ Tüm Puanlar</option>
            <option value="5">⭐⭐⭐⭐⭐ 5 Yıldız</option>
            <option value="4">⭐⭐⭐⭐ 4 Yıldız</option>
            <option value="3">⭐⭐⭐ 3 Yıldız</option>
            <option value="2">⭐⭐ 2 Yıldız</option>
            <option value="1">⭐ 1 Yıldız</option>
          </select>
        </div>

        {/* Search */}
        <div className={styles.searchBar}>
          <FiSearch />
          <input
            type="text"
            placeholder="Ara (ürün adı, müşteri, yorum)..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className={styles.searchInput}
            id="reviews-search"
          />
        </div>
      </div>

      {loading ? (
        <div className={styles.loading}>
          <span className="spinner" style={{ width: 24, height: 24, borderWidth: 3 }} />
          <p style={{ marginTop: 12, color: 'var(--text-muted)' }}>Yorumlar yükleniyor...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className={styles.emptyState}>
          <FiInbox className={styles.emptyIcon} />
          <h3 className={styles.emptyTitle}>Yorum Bulunamadı</h3>
          <p className={styles.emptyText}>
            {search || ratingFilter !== 'all' ? 'Arama kriterlerinize uyan yorum bulunmuyor.' : 'Henüz hiç yorum yapılmamış.'}
          </p>
        </div>
      ) : (
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th style={{ width: '20%' }}>Ürün</th>
                <th style={{ width: '15%' }}>Müşteri</th>
                <th style={{ width: '15%' }}>Puan</th>
                <th style={{ width: '35%' }}>Yorum</th>
                <th style={{ width: '10%' }}>Tarih</th>
                <th style={{ width: '5%', textAlign: 'right' }}>İşlem</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(r => (
                <tr key={r.id}>
                  <td style={{ fontWeight: '600', color: 'var(--text-primary)' }}>
                    {menuItems[r.menuItemId] || 'Silinmiş Ürün'}
                  </td>
                  <td>{r.userName}</td>
                  <td>
                    <span style={{ color: '#ffd60a', fontWeight: 'bold', letterSpacing: 2 }}>
                      {'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}
                    </span>
                  </td>
                  <td style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
                    {r.comment}
                  </td>
                  <td style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    {formatDate(r.createdAt)}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <button
                      className={styles.deleteBtn}
                      onClick={() => setConfirmDeleteId(r.id || null)}
                      title="Yorumu sil"
                      id={`delete-review-${r.id}`}
                    >
                      <FiTrash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDeleteId && (
        <div className={styles.modalOverlay}>
          <div className={styles.modal}>
            <h3 className={styles.modalTitle}>Yorumu Sil</h3>
            <p className={styles.modalText}>
              Bu müşteri yorumunu silmek istediğinizden emin misiniz? Bu işlem geri alınamaz ve menüdeki ortalama puanı etkileyecektir.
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
                id="confirm-delete-review"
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
