'use client';

import React, { useEffect, useState } from 'react';
import { getAllUsers, getUserOrders, adminUpdateUser } from '@/lib/firestore';
import { auth as clientAuth } from '@/lib/firebase';
import { useAuth } from '@/contexts/AuthContext';
import { FiSearch, FiUserPlus, FiEdit2, FiTrash2, FiShield, FiUser, FiPhone, FiMail, FiLock } from 'react-icons/fi';
import toast from 'react-hot-toast';
import styles from './page.module.css';

interface UserData {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: string;
  createdAt: any;
}

export default function AdminUsersPage() {
  const { user: currentAdmin } = useAuth();
  const [users, setUsers] = useState<UserData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState<UserData | null>(null);
  const [userOrders, setUserOrders] = useState<any[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  // Modals
  const [addUserModalOpen, setAddUserModalOpen] = useState(false);
  const [editUserModalOpen, setEditUserModalOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [actioning, setActioning] = useState(false);

  // Form states
  const [newUser, setNewUser] = useState({ name: '', email: '', phone: '', password: '', role: 'user' });
  const [editUser, setEditUser] = useState({ name: '', phone: '', role: 'user' });

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const data = await getAllUsers();
      setUsers(data as UserData[]);
    } catch (err) {
      console.error(err);
      toast.error('Kullanıcılar yüklenirken hata oluştu.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectUser = async (user: UserData) => {
    setSelectedUser(user);
    setOrdersLoading(true);
    try {
      const orders = await getUserOrders(user.id);
      setUserOrders(orders);
    } catch (err) {
      console.error(err);
    } finally {
      setOrdersLoading(false);
    }
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUser.name.trim() || !newUser.email.trim() || !newUser.password.trim()) {
      return toast.error('Lütfen gerekli tüm alanları doldurun.');
    }
    if (newUser.password.length < 6) {
      return toast.error('Şifre en az 6 karakter olmalıdır.');
    }

    try {
      setActioning(true);
      const token = await clientAuth.currentUser?.getIdToken();
      if (!token) throw new Error('Oturum anahtarı alınamadı.');

      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(newUser),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Kullanıcı oluşturulurken bir hata oluştu.');

      toast.success('Kullanıcı başarıyla oluşturuldu.');
      setAddUserModalOpen(false);
      setNewUser({ name: '', email: '', phone: '', password: '', role: 'user' });
      fetchUsers();
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || 'Kullanıcı oluşturulamadı.');
    } finally {
      setActioning(false);
    }
  };

  const handleEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    if (!editUser.name.trim()) return toast.error('İsim alanı boş bırakılamaz.');

    try {
      setActioning(true);
      await adminUpdateUser(selectedUser.id, editUser);
      toast.success('Kullanıcı bilgileri güncellendi.');
      setEditUserModalOpen(false);
      
      // Update local state
      setUsers(prev => prev.map(u => u.id === selectedUser.id ? { ...u, ...editUser } : u));
      setSelectedUser(prev => prev ? { ...prev, ...editUser } : null);
    } catch (err) {
      console.error(err);
      toast.error('Kullanıcı güncellenirken bir hata oluştu.');
    } finally {
      setActioning(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!selectedUser) return;
    if (selectedUser.id === currentAdmin?.uid) {
      return toast.error('Kendi yöneticisi hesabınızı silemezsiniz!');
    }

    try {
      setActioning(true);
      const token = await clientAuth.currentUser?.getIdToken();
      if (!token) throw new Error('Oturum anahtarı alınamadı.');

      const res = await fetch(`/api/admin/users?id=${selectedUser.id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        }
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Kullanıcı silinirken bir hata oluştu.');

      toast.success('Kullanıcı başarıyla silindi.');
      setDeleteConfirmOpen(false);
      setSelectedUser(null);
      fetchUsers();
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || 'Kullanıcı silinemedi.');
    } finally {
      setActioning(false);
    }
  };

  const filtered = users.filter(u =>
    u.name?.toLowerCase().includes(search.toLowerCase()) ||
    u.email?.toLowerCase().includes(search.toLowerCase())
  );

  const formatDate = (ts: any) => {
    if (!ts) return '';
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    return d.toLocaleDateString('tr-TR');
  };

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.pageTitle}>Kullanıcı Yönetimi</h1>
          <span className={styles.count}>{users.length} kayıtlı kullanıcı</span>
        </div>
        <button className="btn btn-primary" onClick={() => setAddUserModalOpen(true)}>
          <FiUserPlus /> Yeni Kullanıcı Ekle
        </button>
      </div>

      <div className={styles.searchBar}>
        <FiSearch />
        <input
          type="text"
          placeholder="İsim veya email ara..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className={styles.searchInput}
          id="users-search"
        />
      </div>

      <div className={`${styles.layout} ${selectedUser ? styles.hasDetail : ''}`}>
        {/* Users Table */}
        <div className={styles.tableWrapper}>
          {loading ? (
            <div className={styles.loading}>Yükleniyor...</div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Kullanıcı</th>
                  <th>Telefon</th>
                  <th>Rol</th>
                  <th>Kayıt Tarihi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(u => (
                  <tr
                    key={u.id}
                    onClick={() => handleSelectUser(u)}
                    className={`${styles.row} ${selectedUser?.id === u.id ? styles.selected : ''}`}
                  >
                    <td>
                      <div className={styles.userInfo}>
                        <div className={styles.avatar}>{u.name?.charAt(0)?.toUpperCase() || 'U'}</div>
                        <div>
                          <div className={styles.userName}>{u.name}</div>
                          <div className={styles.userEmail}>{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className={styles.phone}>{u.phone || '—'}</td>
                    <td>
                      <span className={`badge ${u.role === 'admin' ? 'badge-primary' : u.role === 'kitchen' ? 'badge-success' : 'badge-muted'}`}>
                        {u.role === 'admin' ? '🛡️ Admin' : u.role === 'kitchen' ? '🍳 Mutfak Personeli' : '👤 Kullanıcı'}
                      </span>
                    </td>
                    <td className={styles.date}>{formatDate(u.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Backdrop for mobile modal */}
        {selectedUser && (
          <div className={styles.modalBackdrop} onClick={() => setSelectedUser(null)} />
        )}

        {/* User Detail */}
        {selectedUser && (
          <div className={styles.detailPanel}>
            <div className={styles.detailHeader}>
              <h3 className={styles.detailTitle}>{selectedUser.name}</h3>
              <button className={styles.closeBtn} onClick={() => setSelectedUser(null)}>✕</button>
            </div>
            <p className={styles.detailEmail}>{selectedUser.email}</p>
            {selectedUser.phone && <p className={styles.detailPhone}>📱 {selectedUser.phone}</p>}
            
            <div className={styles.detailActions} style={{ display: 'flex', gap: '8px', marginTop: '16px', marginBottom: '24px' }}>
              <button 
                className="btn btn-secondary btn-sm" 
                onClick={() => {
                  setEditUser({ name: selectedUser.name, phone: selectedUser.phone || '', role: selectedUser.role });
                  setEditUserModalOpen(true);
                }}
                style={{ flex: 1 }}
              >
                <FiEdit2 /> Düzenle
              </button>
              {selectedUser.id !== currentAdmin?.uid && (
                <button 
                  className="btn btn-secondary btn-sm" 
                  onClick={() => setDeleteConfirmOpen(true)}
                  style={{ color: '#ef4444', borderColor: 'rgba(239, 68, 68, 0.2)', flex: 1 }}
                >
                  <FiTrash2 /> Sil
                </button>
              )}
            </div>

            <div className={styles.orderHistory}>
              <h4 className={styles.orderHistoryTitle}>Sipariş Geçmişi</h4>
              {ordersLoading ? (
                <p className={styles.loading}>Yükleniyor...</p>
              ) : userOrders.length === 0 ? (
                <p className={styles.noOrders}>Henüz sipariş yok</p>
              ) : (
                <div className={styles.orderList}>
                  {userOrders.map(order => (
                    <div key={order.id} className={styles.orderItem}>
                      <span className={`badge status-${order.status}`}>{order.status}</span>
                      <span className={styles.orderTotal}>₺{order.total.toFixed(2)}</span>
                      <span className={styles.orderDate}>
                        {order.createdAt?.toDate ? order.createdAt.toDate().toLocaleDateString('tr-TR') : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Add User Modal */}
      {addUserModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modal}>
            <h3 className={styles.modalTitle}>Yeni Kullanıcı Ekle</h3>
            <form onSubmit={handleAddUser} className={styles.modalForm}>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Ad Soyad *</label>
                <div className={styles.inputWrapper}>
                  <FiUser className={styles.inputIcon} />
                  <input
                    type="text"
                    required
                    value={newUser.name}
                    onChange={e => setNewUser(prev => ({ ...prev, name: e.target.value }))}
                    className={styles.formInput}
                    placeholder="Ad Soyad"
                  />
                </div>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>E-posta *</label>
                <div className={styles.inputWrapper}>
                  <FiMail className={styles.inputIcon} />
                  <input
                    type="email"
                    required
                    value={newUser.email}
                    onChange={e => setNewUser(prev => ({ ...prev, email: e.target.value }))}
                    className={styles.formInput}
                    placeholder="ornek@email.com"
                  />
                </div>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Telefon</label>
                <div className={styles.inputWrapper}>
                  <FiPhone className={styles.inputIcon} />
                  <input
                    type="tel"
                    value={newUser.phone}
                    onChange={e => setNewUser(prev => ({ ...prev, phone: e.target.value }))}
                    className={styles.formInput}
                    placeholder="05XX XXX XX XX"
                  />
                </div>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Şifre *</label>
                <div className={styles.inputWrapper}>
                  <FiLock className={styles.inputIcon} />
                  <input
                    type="password"
                    required
                    value={newUser.password}
                    onChange={e => setNewUser(prev => ({ ...prev, password: e.target.value }))}
                    className={styles.formInput}
                    placeholder="En az 6 karakter"
                  />
                </div>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Rol</label>
                <div className={styles.inputWrapper}>
                  <FiShield className={styles.inputIcon} />
                  <select
                    value={newUser.role}
                    onChange={e => setNewUser(prev => ({ ...prev, role: e.target.value }))}
                    className={styles.formSelect}
                  >
                    <option value="user">👤 Kullanıcı</option>
                    <option value="admin">🛡️ Admin</option>
                    <option value="kitchen">🍳 Mutfak Personeli (KDS)</option>
                  </select>
                </div>
              </div>

              <div className={styles.modalActions}>
                <button
                  type="button"
                  onClick={() => setAddUserModalOpen(false)}
                  className={styles.cancelBtn}
                  disabled={actioning}
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  className={styles.confirmBtn}
                  style={{ background: 'var(--primary)' }}
                  disabled={actioning}
                >
                  {actioning ? 'Ekleniyor...' : 'Kullanıcıyı Ekle'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {editUserModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modal}>
            <h3 className={styles.modalTitle}>Kullanıcı Bilgilerini Düzenle</h3>
            <form onSubmit={handleEditUser} className={styles.modalForm}>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Ad Soyad *</label>
                <div className={styles.inputWrapper}>
                  <FiUser className={styles.inputIcon} />
                  <input
                    type="text"
                    required
                    value={editUser.name}
                    onChange={e => setEditUser(prev => ({ ...prev, name: e.target.value }))}
                    className={styles.formInput}
                    placeholder="Ad Soyad"
                  />
                </div>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Telefon</label>
                <div className={styles.inputWrapper}>
                  <FiPhone className={styles.inputIcon} />
                  <input
                    type="tel"
                    value={editUser.phone}
                    onChange={e => setEditUser(prev => ({ ...prev, phone: e.target.value }))}
                    className={styles.formInput}
                    placeholder="05XX XXX XX XX"
                  />
                </div>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Rol</label>
                <div className={styles.inputWrapper}>
                  <FiShield className={styles.inputIcon} />
                  <select
                    value={editUser.role}
                    onChange={e => setEditUser(prev => ({ ...prev, role: e.target.value }))}
                    className={styles.formSelect}
                  >
                    <option value="user">👤 Kullanıcı</option>
                    <option value="admin">🛡️ Admin</option>
                    <option value="kitchen">🍳 Mutfak Personeli (KDS)</option>
                  </select>
                </div>
              </div>

              <div className={styles.modalActions}>
                <button
                  type="button"
                  onClick={() => setEditUserModalOpen(false)}
                  className={styles.cancelBtn}
                  disabled={actioning}
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  className={styles.confirmBtn}
                  style={{ background: 'var(--primary)' }}
                  disabled={actioning}
                >
                  {actioning ? 'Kaydediliyor...' : 'Kaydet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete User Confirmation Modal */}
      {deleteConfirmOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modal}>
            <h3 className={styles.modalTitle}>Kullanıcıyı Sil</h3>
            <p className={styles.modalText}>
              <strong>{selectedUser?.name}</strong> isimli kullanıcıyı silmek istediğinizden emin misiniz?
              Bu işlem kullanıcının Firebase Authentication kaydını ve Firestore profilini kalıcı olarak silecektir. Bu işlem geri alınamaz.
            </p>
            <div className={styles.modalActions}>
              <button
                type="button"
                onClick={() => setDeleteConfirmOpen(false)}
                className={styles.cancelBtn}
                disabled={actioning}
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={handleDeleteUser}
                className={styles.confirmBtn}
                style={{ background: '#ef4444' }}
                disabled={actioning}
              >
                {actioning ? 'Siliniyor...' : 'Evet, Sil'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
