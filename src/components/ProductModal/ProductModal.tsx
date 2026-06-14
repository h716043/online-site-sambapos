'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { MenuItem, Portion, OrderTagGroup, OrderTag, getAllReviews, Review } from '@/lib/firestore';
import { useCart, SelectedTag } from '@/contexts/CartContext';
import { useTranslation } from '@/contexts/LanguageContext';
import { FiX, FiMinus, FiPlus, FiAlertCircle } from 'react-icons/fi';
import toast from 'react-hot-toast';
import styles from './ProductModal.module.css';

interface ProductModalProps {
  item: MenuItem;
  onClose: () => void;
  userAllergens?: string[];
  userDietPreference?: string;
}

export default function ProductModal({ item, onClose, userAllergens, userDietPreference }: ProductModalProps) {
  const { addItem } = useCart();
  const { language, t } = useTranslation();
  const [selectedPortion, setSelectedPortion] = useState<Portion | null>(null);
  const [selectedTags, setSelectedTags] = useState<{ [groupId: string]: SelectedTag[] }>({});
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');
  const [validationErrors, setValidationErrors] = useState<{ [groupId: string]: string }>({});
  const [isValid, setIsValid] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);

  // Get localized name and description
  const itemName = language === 'tr' ? item.name : (item[`name_${language}` as keyof MenuItem] as string || item.name);
  const itemDescription = language === 'tr' ? item.description : (item[`description_${language}` as keyof MenuItem] as string || item.description);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!item.id) return;
    getAllReviews()
      .then(all => {
        setReviews(all.filter(r => r.menuItemId === item.id));
        setReviewsLoading(false);
      })
      .catch(err => {
        console.error('Reviews load error:', err);
        setReviewsLoading(false);
      });
  }, [item.id]);

  // Varsayılan porsiyonu seç (varsa)
  useEffect(() => {
    if (item.portions && item.portions.length > 0) {
      setSelectedPortion(item.portions[0]);
    } else {
      setSelectedPortion(null);
    }
  }, [item]);

  // Porsiyon değiştiğinde seçili etiketleri sıfırla
  useEffect(() => {
    setSelectedTags({});
    setValidationErrors({});
  }, [selectedPortion]);

  // Etiketlerin doğruluğunu (min/max limitlerini) denetle
  useEffect(() => {
    if (!selectedPortion) {
      setIsValid(true);
      return;
    }

    const errors: { [groupId: string]: string } = {};
    const groups = (selectedPortion.orderTagGroups || [])
      .filter(g => g.name.toLowerCase() !== 'freetag');

    for (const group of groups) {
      const selections = selectedTags[String(group.id)] || [];
      const totalQuantity = selections.reduce((sum, s) => sum + (s.quantity || 1), 0);

      if (group.min > 0 && totalQuantity < group.min) {
        errors[String(group.id)] = t('menu.minSelection', 'En az {min} adet seçmelisiniz.').replace('{min}', String(group.min)) + ` (${t('menu.current', 'Şu an')}: ${totalQuantity})`;
      } else if (group.max > 0 && totalQuantity > group.max) {
        errors[String(group.id)] = t('menu.maxSelection', 'En fazla {max} adet seçebilirsiniz.').replace('{max}', String(group.max)) + ` (${t('menu.current', 'Şu an')}: ${totalQuantity})`;
      }
    }

    setValidationErrors(errors);
    setIsValid(Object.keys(errors).length === 0);
  }, [selectedTags, selectedPortion]);

  const handlePortionSelect = (portion: Portion) => {
    setSelectedPortion(portion);
  };

  const handleQuantityChange = (group: OrderTagGroup, tag: OrderTag, newQty: number) => {
    const currentSelections = selectedTags[String(group.id)] || [];

    if (group.max === 1) {
      if (newQty <= 0) {
        setSelectedTags(prev => ({
          ...prev,
          [String(group.id)]: []
        }));
      } else {
        setSelectedTags(prev => ({
          ...prev,
          [String(group.id)]: [{
            groupId: String(group.id),
            groupName: group.name,
            tagId: String(tag.id),
            tagName: tag.name,
            price: tag.price || 0,
            quantity: 1
          }]
        }));
      }
      return;
    }

    const currentTagSelection = currentSelections.find(s => String(s.tagId) === String(tag.id));
    const currentTagQty = currentTagSelection ? (currentTagSelection.quantity || 1) : 0;
    
    // Grubun toplam seçilen miktarı (bu elemanın eski miktarı hariç)
    const groupTotalQtyWithoutThis = currentSelections
      .filter(s => String(s.tagId) !== String(tag.id))
      .reduce((sum, s) => sum + (s.quantity || 1), 0);
    
    const potentialNewGroupTotal = groupTotalQtyWithoutThis + newQty;

    if (newQty > 0) {
      if (group.max > 0 && potentialNewGroupTotal > group.max) {
        toast.error(t('menu.maxSelection', 'En fazla {max} adet seçebilirsiniz.').replace('{max}', String(group.max)));
        return;
      }
      if (tag.maxQuantity && tag.maxQuantity > 0 && newQty > tag.maxQuantity) {
        toast.error(t('menu.maxSelectionForOption', 'Bu seçenekten en fazla {max} adet seçebilirsiniz.').replace('{max}', String(tag.maxQuantity)));
        return;
      }

      // Güncelle veya Ekle
      const updatedSelections = [...currentSelections];
      const index = updatedSelections.findIndex(s => String(s.tagId) === String(tag.id));
      if (index >= 0) {
        updatedSelections[index] = {
          ...updatedSelections[index],
          quantity: newQty
        };
      } else {
        updatedSelections.push({
          groupId: String(group.id),
          groupName: group.name,
          tagId: String(tag.id),
          tagName: tag.name,
          price: tag.price || 0,
          quantity: newQty
        });
      }

      setSelectedTags(prev => ({
        ...prev,
        [String(group.id)]: updatedSelections
      }));
    } else {
      // Çıkar
      const updatedSelections = currentSelections.filter(s => String(s.tagId) !== String(tag.id));
      setSelectedTags(prev => ({
        ...prev,
        [String(group.id)]: updatedSelections
      }));
    }
  };

  // Fiyat hesaplama
  const basePrice = selectedPortion ? selectedPortion.price : item.price;
  const optionsPrice = Object.values(selectedTags)
    .flat()
    .reduce((sum, tag) => sum + tag.price * (tag.quantity || 1), 0);
  const unitPrice = basePrice + optionsPrice;
  const totalPrice = unitPrice * quantity;

  const handleAddToCart = () => {
    if (!isValid) {
      toast.error(t('cart.addressFormError', 'Lütfen zorunlu alanları doldurun!'));
      return;
    }

    if (item.stock !== undefined && quantity > item.stock) {
      toast.error(t('menu.maxStockReached', 'Üzgünüz, bu üründen en fazla {stock} adet sipariş verebilirsiniz.').replace('{stock}', String(item.stock)));
      return;
    }

    // Seçilen etiketleri sıralı bir listeye dönüştür (hash tutarlılığı için)
    const selectedTagsList = Object.values(selectedTags).flat();

    // Eğer freetag grubu varsa ve kullanıcı özel not yazdıysa, bunu selectedTags listesine ekle (SambaPOS uyumluluğu için)
    const freetagGroup = selectedPortion?.orderTagGroups?.find(
      g => g.name.toLowerCase() === 'freetag'
    );
    if (freetagGroup && note.trim()) {
      selectedTagsList.push({
        groupId: String(freetagGroup.id),
        groupName: freetagGroup.name,
        tagId: note.trim(),
        tagName: note.trim(),
        price: 0,
        quantity: 1
      });
    }

    selectedTagsList.sort((a, b) => String(a.tagId).localeCompare(String(b.tagId)));

    // Benzersiz sepet öğesi ID'si oluştur: itemId + portionName + tagIdsHash + tagQtys
    const tagsHash = selectedTagsList.map(t => `${String(t.groupId)}:${String(t.tagId)}:${t.quantity || 1}`).join('|');
    const portionName = selectedPortion ? selectedPortion.name : '';
    const cartItemId = `${item.id}-${portionName}-${tagsHash}`;

    // Sepet öğesi adını oluştur (varsa porsiyon adını ekle)
    const displayName = portionName ? `${itemName} (${portionName})` : itemName;

    addItem({
      id: cartItemId,
      menuItemId: item.id!,
      name: displayName,
      price: unitPrice,
      quantity: quantity,
      image: item.image,
      portionName: portionName || undefined,
      selectedTags: selectedTagsList.length > 0 ? selectedTagsList : undefined,
      note: note.trim() || undefined
    });

    toast.success(`${displayName} ${t('menu.addedToCart', 'sepete eklendi!')}`);
    onClose();
  };

  if (!mounted) return null;

  return createPortal(
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={e => e.stopPropagation()}>
        <button className={styles.closeBtn} onClick={onClose}>
          <FiX size={20} />
        </button>

        {item.image && (
          <div className={styles.imageWrapper}>
            <img src={item.image} alt={itemName} className={styles.image} />
          </div>
        )}

        <div className={styles.content}>
          <h2 className={styles.title}>{itemName}</h2>
          {itemDescription && <p className={styles.description}>{itemDescription}</p>}

          {/* Allergen & Diet Alert Box */}
          {(() => {
            const matchedAllergens = Array.isArray(item.allergens) && Array.isArray(userAllergens)
              ? item.allergens.filter(alg => userAllergens.includes(alg))
              : [];
            const hasAllergenWarning = matchedAllergens.length > 0;

            let hasDietMismatch = false;
            if (userDietPreference === 'vegetarian' && !item.isVegetarian && !item.isVegan) {
              hasDietMismatch = true;
            } else if (userDietPreference === 'vegan' && !item.isVegan) {
              hasDietMismatch = true;
            } else if (userDietPreference === 'glutenFree' && !item.isGlutenFree) {
              hasDietMismatch = true;
            }

            if (!hasAllergenWarning && !hasDietMismatch) return null;

            return (
              <div style={{
                marginTop: '12px',
                marginBottom: '12px',
                padding: '10px 14px',
                background: 'rgba(239, 68, 68, 0.08)',
                border: '1px dashed rgba(239, 68, 68, 0.3)',
                borderRadius: 'var(--radius-sm)',
                fontSize: '12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                color: '#ef4444',
                fontWeight: '600'
              }}>
                {hasAllergenWarning && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span>⚠️</span>
                    <span>
                      {language === 'tr' 
                        ? `Alerjeniniz: Bu ürün duyarlı olduğunuz (${matchedAllergens.map(a => a === 'gluten' ? 'Glüten' : a === 'dairy' ? 'Süt/Laktoz' : a === 'nuts' ? 'Kuruyemiş' : a === 'shellfish' ? 'Deniz Ürünleri' : a === 'eggs' ? 'Yumurta' : a === 'soy' ? 'Soya' : a === 'fish' ? 'Balık' : 'Susam').join(', ')}) içeriğe sahiptir!` 
                        : `Allergen warning: Contains your allergen (${matchedAllergens.join(', ')})!`}
                    </span>
                  </div>
                )}
                {hasDietMismatch && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span>🚫</span>
                    <span>
                      {language === 'tr' 
                        ? `Diyetinizle Uyuşmuyor: Tercihiniz ${userDietPreference === 'vegetarian' ? 'Vejetaryen' : userDietPreference === 'vegan' ? 'Vegan' : 'Glütensiz'} ancak bu yemek uymamaktadır.` 
                        : `Does not match your diet preference (${userDietPreference})`}
                    </span>
                  </div>
                )}
              </div>
            );
          })()}

          {(item.calories || (item.allergens && item.allergens.length > 0)) && (
            <div className={styles.nutritionBar}>
              {item.calories && (
                <div className={styles.calorieBadge}>
                  <span className={styles.fireIcon}>🔥</span>
                  <span>{item.calories} kcal</span>
                </div>
              )}
              {item.allergens && item.allergens.length > 0 && (
                <div className={styles.allergenSection}>
                  <span className={styles.warningIcon}>⚠️</span>
                  <span className={styles.allergenLabel}>{t('menu.allergens', 'Alerjen Uyarısı:')}</span>
                  <div className={styles.allergenBadges}>
                    {item.allergens.map(a => (
                      <span key={a} className={styles.allergenBadge}>{a}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 1. Porsiyon Seçimi (Birden fazla varsa) */}
          {item.portions && item.portions.length > 1 && (
            <div className={styles.section}>
              <h3 className={styles.sectionTitle}>{t('menu.portion', 'Porsiyon Seçin')}</h3>
              <div className={styles.portionsGrid}>
                {item.portions.map(portion => (
                  <label
                    key={portion.name}
                    className={`${styles.portionCard} ${selectedPortion?.name === portion.name ? styles.activePortion : ''}`}
                  >
                    <input
                      type="radio"
                      name="portion"
                      checked={selectedPortion?.name === portion.name}
                      onChange={() => handlePortionSelect(portion)}
                      className={styles.hiddenRadio}
                    />
                    <div className={styles.portionInfo}>
                      <span className={styles.portionName}>{portion.name}</span>
                      <span className={styles.portionPrice}>₺{portion.price.toFixed(2)}</span>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* 2. Sipariş Etiketleri (Seçenekler) */}
          {selectedPortion?.orderTagGroups && selectedPortion.orderTagGroups.length > 0 && (
            <div className={styles.section}>
              <h3 className={styles.sectionTitle}>{t('menu.options', 'Seçenekler')}</h3>
              {selectedPortion.orderTagGroups
                .filter(group => group.name.toLowerCase() !== 'freetag')
                .map(group => {
                const selections = selectedTags[String(group.id)] || [];
                const hasError = !!validationErrors[String(group.id)];
                const groupTotalQty = selections.reduce((sum, s) => sum + (s.quantity || 1), 0);

                return (
                  <div key={String(group.id)} className={`${styles.tagGroup} ${hasError ? styles.groupError : ''}`}>
                    <div className={styles.groupHeader}>
                      <div>
                        <span className={styles.groupName}>
                          {group.name} ({t('menu.min', 'MİN')}: {group.min}, {t('menu.max', 'MAKS')}: {group.max})
                        </span>
                        {group.min > 0 && <span className={styles.requiredBadge}>* {t('menu.required', 'Zorunlu')}</span>}
                      </div>
                    </div>

                    {hasError && (
                      <div className={styles.errorMsg}>
                        <FiAlertCircle size={14} style={{ marginRight: 4 }} />
                        {validationErrors[String(group.id)]}
                      </div>
                    )}

                    <div className={styles.optionsList}>
                      {group.tags.map(tag => {
                        const selection = selections.find(s => String(s.tagId) === String(tag.id));
                        const isSelected = !!selection;
                        const currentQty = selection ? (selection.quantity || 1) : 0;

                        // Max limit check: if group.max > 0, check if groupTotalQty >= group.max
                        const isGroupMaxReached = group.max > 0 && group.max !== 1 && groupTotalQty >= group.max;
                        const isTagMaxReached = tag.maxQuantity ? tag.maxQuantity > 0 && currentQty >= tag.maxQuantity : false;

                        return (
                          <div
                            key={String(tag.id)}
                            className={`${styles.optionRow} ${isSelected ? styles.activeOptionRow : ''}`}
                          >
                            <div
                              className={styles.optionRowLeft}
                              onClick={() => {
                                if (isSelected) {
                                  handleQuantityChange(group, tag, 0);
                                } else {
                                  if (group.max === 1) {
                                    handleQuantityChange(group, tag, 1);
                                  } else {
                                    if (isGroupMaxReached) {
                                      toast.error(t('menu.maxSelection', 'En fazla {max} adet seçebilirsiniz.').replace('{max}', String(group.max)));
                                      return;
                                    }
                                    handleQuantityChange(group, tag, 1);
                                  }
                                }
                              }}
                            >
                              <input
                                type={group.max === 1 ? 'radio' : 'checkbox'}
                                checked={isSelected}
                                onChange={() => {}} // onClick on wrapper handles it
                                className={styles.optionInput}
                              />
                              <span className={styles.optionName}>
                                {tag.name}
                                {tag.price > 0 && (
                                  <span className={styles.optionPrice}> (+₺{tag.price.toFixed(2)})</span>
                                )}
                              </span>
                            </div>

                            {group.max !== 1 && (
                              <div className={styles.optionRowRight}>
                                <div className={styles.optionCounter}>
                                  <button
                                    type="button"
                                    className={styles.optionCounterBtn}
                                    disabled={!isSelected}
                                    onClick={() => handleQuantityChange(group, tag, currentQty - 1)}
                                  >
                                    <FiMinus size={12} />
                                  </button>
                                  <span className={styles.optionCounterText}>
                                    {isSelected ? currentQty : 1}
                                  </span>
                                  <button
                                    type="button"
                                    className={styles.optionCounterBtn}
                                    disabled={isGroupMaxReached || isTagMaxReached}
                                    onClick={() => handleQuantityChange(group, tag, currentQty + 1)}
                                  >
                                    <FiPlus size={12} />
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 3. Özel Not */}
          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>{t('menu.specialNote', 'Özel Not')}</h3>
            <textarea
              value={note}
              onChange={e => setNote(e.target.value)}
              placeholder={t('menu.specialNotePlaceholder', 'Sos istemiyorum, acı olmasın vb...')}
              rows={2}
              className={styles.noteInput}
            />
          </div>

          {/* 4. Değerlendirmeler & Yorumlar */}
          <div className={styles.section} style={{ borderTop: '1px solid var(--border)', paddingTop: '16px', marginTop: '16px' }}>
            <h3 className={styles.sectionTitle} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
              <span>💬 {t('menu.comments', 'Yemek Yorumları')}</span>
              <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>({reviews.length} {t('menu.commentsCount', 'yorum')})</span>
            </h3>
            
            {reviewsLoading ? (
              <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{t('menu.loadingComments', 'Yorumlar yükleniyor...')}</p>
            ) : reviews.length === 0 ? (
              <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{t('menu.noComments', 'Bu yemek için henüz yorum yapılmamış. İlk yorumu siz yapın!')}</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '200px', overflowY: 'auto', paddingRight: '4px', marginTop: '8px' }}>
                {reviews.map(r => (
                  <div key={r.id} style={{ background: 'var(--bg-input, #1e293b)', borderRadius: 'var(--radius-sm)', padding: '10px 12px', border: '1px solid var(--border)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px', width: '100%' }}>
                      <span style={{ fontSize: '13px', fontWeight: 'bold', color: 'var(--text-primary)' }}>{r.userName}</span>
                      <span style={{ fontSize: '12px', color: '#ffd60a', fontWeight: 'bold' }}>
                        {'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}
                      </span>
                    </div>
                    <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: 0, lineHeight: '1.4' }}>{r.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className={styles.footer}>
          {item.stock !== undefined && item.stock <= 10 && (
            <div style={{ position: 'absolute', top: '2px', left: '24px', fontSize: '11px', color: '#f59e0b', fontWeight: 'bold' }}>
              ⚠️ {t('menu.lowStockAlert', 'Son {stock} adet stok kaldı!').replace('{stock}', String(item.stock))}
            </div>
          )}
          <div className={styles.quantityControl}>
            <button
              onClick={() => setQuantity(q => Math.max(1, q - 1))}
              className={styles.qtyBtn}
              type="button"
            >
              <FiMinus size={16} />
            </button>
            <span className={styles.qtyText}>{quantity}</span>
            <button
              onClick={() => setQuantity(q => item.stock !== undefined ? Math.min(item.stock, q + 1) : q + 1)}
              className={styles.qtyBtn}
              type="button"
            >
              <FiPlus size={16} />
            </button>
          </div>

          <button
            type="button"
            onClick={handleAddToCart}
            disabled={!isValid}
            className={`${styles.addBtn} ${!isValid ? styles.disabledBtn : ''}`}
          >
            {t('menu.addToCart', 'Sepete Ekle')} • ₺{totalPrice.toFixed(2)}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
