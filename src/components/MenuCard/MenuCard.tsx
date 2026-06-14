'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { MenuItem } from '@/lib/firestore';
import { useCart } from '@/contexts/CartContext';
import { useTranslation } from '@/contexts/LanguageContext';
import { FiPlus, FiMinus, FiShoppingCart, FiHeart } from 'react-icons/fi';
import { FaHeart } from 'react-icons/fa';
import { triggerFlyAnimation } from '@/lib/animation';
import styles from './MenuCard.module.css';
import toast from 'react-hot-toast';

const TAG_COLORS: Record<string, { bg: string; color: string; emoji: string; translationKey: string }> = {
  'acılı':       { bg: 'rgba(239,68,68,0.15)',   color: '#ef4444', emoji: '🌶️', translationKey: 'menu.spicy' },
  'vejetaryen':  { bg: 'rgba(34,197,94,0.15)',   color: '#22c55e', emoji: '🌱', translationKey: 'menu.vegetarian' },
  'vegan':       { bg: 'rgba(34,197,94,0.15)',   color: '#22c55e', emoji: '🌿', translationKey: 'menu.vegan' },
  'glütensiz':   { bg: 'rgba(245,158,11,0.15)',  color: '#f59e0b', emoji: '🌾', translationKey: 'menu.glutenFree' },
  'çok satan':   { bg: 'rgba(255,107,53,0.15)',  color: '#ff6b35', emoji: '🔥', translationKey: 'menu.bestSeller' },
  'yeni':        { bg: 'rgba(59,130,246,0.15)',  color: '#3b82f6', emoji: '✨', translationKey: 'menu.new' },
  'önerilen':    { bg: 'rgba(168,85,247,0.15)',  color: '#a855f7', emoji: '⭐', translationKey: 'menu.recommended' },
};

function getTagDetails(tag: string, t: (k: string, d: string) => string) {
  const key = tag.toLowerCase();
  const style = TAG_COLORS[key];
  if (style) {
    return {
      bg: style.bg,
      color: style.color,
      emoji: style.emoji,
      label: t(style.translationKey, tag)
    };
  }
  return {
    bg: 'rgba(100,116,139,0.15)',
    color: '#94a3b8',
    emoji: '🏷️',
    label: tag
  };
}

interface MenuCardProps {
  item: MenuItem;
  onAddClick?: (item: MenuItem) => void;
  isCompact?: boolean;
  isFavorite?: boolean;
  onFavoriteToggle?: (id: string) => void;
  ratingStats?: { average: number; count: number };
  userAllergens?: string[];
  userDietPreference?: string;
}

export default function MenuCard({ 
  item, 
  onAddClick, 
  isCompact, 
  isFavorite = false, 
  onFavoriteToggle, 
  ratingStats,
  userAllergens,
  userDietPreference
}: MenuCardProps) {
  const { items, addItem, updateQuantity } = useCart();
  const { language, t } = useTranslation();
  const [imgError, setImgError] = useState(false);

  // Get localized name and description
  const itemName = language === 'tr' ? item.name : (item[`name_${language}` as keyof MenuItem] as string || item.name);
  const itemDescription = language === 'tr' ? item.description : (item[`description_${language}` as keyof MenuItem] as string || item.description);

  // Bu ürünün porsiyonlu/özelleştirilebilir olup olmadığını anla
  const isCustomizable = Array.isArray(item.portions) && item.portions.length > 0;

  // Sepetteki toplam miktar
  const totalQuantity = items
    .filter(i => i.menuItemId === item.id)
    .reduce((sum, i) => sum + i.quantity, 0);

  // Basit ürünler için (porsiyon seçeneği olmayan) tekil adet
  const simpleCartItem = items.find(i => i.id === item.id);
  const simpleQuantity = simpleCartItem?.quantity || 0;

  const handleAdd = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (isCustomizable) {
      if (onAddClick) onAddClick(item);
    } else {
      triggerFlyAnimation(e.currentTarget);
      addItem({
        id: item.id!,
        menuItemId: item.id!,
        name: itemName,
        price: item.price,
        image: item.image,
      });
      toast.success(`${itemName} ${t('menu.addedToCart', 'sepete eklendi!')}`);
    }
  };

  const handleIncrease = (e: React.MouseEvent<HTMLButtonElement>) => {
    triggerFlyAnimation(e.currentTarget);
    updateQuantity(item.id!, simpleQuantity + 1);
  };
  const handleDecrease = () => updateQuantity(item.id!, simpleQuantity - 1);

  return (
    <div className={`${styles.card} ${isCompact ? styles.compact : ''}`}>
      <div className={styles.imageWrapper}>
        {item.image && !imgError ? (
          <img
            src={item.image}
            alt={itemName}
            className={styles.image}
            onError={() => setImgError(true)}
          />
        ) : (
          <div className={styles.imagePlaceholder}>🍽️</div>
        )}
        <button
          className={`${styles.favoriteBtn} ${isFavorite ? styles.favorited : ''}`}
          onClick={(e) => { e.stopPropagation(); if (onFavoriteToggle) onFavoriteToggle(item.id!); }}
          title={isFavorite ? t('menu.removeFromFavorites', 'Favorilerden Çıkar') : t('menu.addToFavorites', 'Favorilere Ekle')}
          id={`favorite-${item.id}`}
        >
          {isFavorite ? <FaHeart size={16} /> : <FiHeart size={16} />}
        </button>
        {item.tags.length > 0 && (
          <div className={styles.topTags}>
            {item.tags.slice(0, 2).map(tag => {
              const details = getTagDetails(tag, t);
              return (
                <span key={tag} className={styles.topTag} style={{ background: details.bg, color: details.color }}>
                  {details.emoji} {details.label}
                </span>
              );
            })}
          </div>
        )}
        {/* Stok Badge */}
        {item.stock === 0 && (
          <div className={styles.outOfStockOverlay}>
            <span>{t('menu.outOfStock', 'Tükendi')}</span>
          </div>
        )}
        {item.stock !== undefined && item.stock > 0 && item.stock <= 10 && (
          <div className={styles.lowStockBadge}>
            {t('menu.lowStockAlert', 'Son {stock} adet!').replace('{stock}', String(item.stock))}
          </div>
        )}
      </div>

      <div className={styles.body}>
        <h3 className={styles.name}>{itemName}</h3>
        {ratingStats && ratingStats.count > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: '#ffd60a', fontWeight: '700', marginTop: '2px', marginBottom: '4px' }}>
            <span>★</span>
            <span>{ratingStats.average.toFixed(1)}</span>
            <span style={{ color: 'var(--text-muted, #888)', fontWeight: '400' }}>({ratingStats.count})</span>
          </div>
        )}
        {itemDescription && (
          <p className={styles.description}>{itemDescription}</p>
        )}

        {/* Allergen & Diet Alerts */}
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
              marginTop: '8px',
              padding: '8px 10px',
              background: 'rgba(239, 68, 68, 0.08)',
              border: '1px dashed rgba(239, 68, 68, 0.3)',
              borderRadius: 'var(--radius-sm)',
              fontSize: '11px',
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
              color: '#ef4444',
              fontWeight: '600'
            }}>
              {hasAllergenWarning && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <span>⚠️</span>
                  <span>
                    {language === 'tr' 
                      ? `Alerjen Uyarısı: Bu ürün ${matchedAllergens.map(a => a === 'gluten' ? 'Glüten' : a === 'dairy' ? 'Süt/Laktoz' : a === 'nuts' ? 'Kuruyemiş' : a === 'shellfish' ? 'Deniz Ürünleri' : a === 'eggs' ? 'Yumurta' : a === 'soy' ? 'Soya' : a === 'fish' ? 'Balık' : 'Susam').join(', ')} içeriyor!` 
                      : `Allergen Warning: Contains ${matchedAllergens.join(', ')}!`}
                  </span>
                </div>
              )}
              {hasDietMismatch && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <span>🚫</span>
                  <span>
                    {language === 'tr' 
                      ? `Diyet Tercihinizle Uyuşmuyor (${userDietPreference === 'vegetarian' ? 'Vejetaryen' : userDietPreference === 'vegan' ? 'Vegan' : 'Glütensiz'})` 
                      : `Does not match your diet (${userDietPreference})`}
                  </span>
                </div>
              )}
            </div>
          );
        })()}
        {item.tags.length > 2 && (
          <div className={styles.tags}>
            {item.tags.slice(2).map(tag => {
              const details = getTagDetails(tag, t);
              return (
                <span key={tag} className={styles.tag} style={{ background: details.bg, color: details.color }}>
                  {details.emoji} {details.label}
                </span>
              );
            })}
          </div>
        )}

        <div className={styles.footer}>
          <span className={styles.price}>
            {isCustomizable && item.portions && item.portions.length > 1 ? (
              isCompact ? (
                `₺${Math.min(...item.portions.map(p => p.price)).toFixed(0)}+`
              ) : (
                `₺${Math.min(...item.portions.map(p => p.price)).toFixed(0)} ${t('menu.startingFrom', '\'den başlayan')}`
              )
            ) : (
              isCompact ? `₺${item.price.toFixed(0)}` : `₺${item.price.toFixed(2)}`
            )}
          </span>
          
          {item.stock === 0 ? (
            <button className={`btn btn-sm ${styles.addBtn}`} disabled style={{ opacity: 0.5 }}>
              {t('menu.outOfStock', 'Tükendi')}
            </button>
          ) : isCustomizable ? (
            <button className={`btn btn-primary btn-sm ${styles.addBtn}`} onClick={handleAdd} id={`add-${item.id}`}>
              <FiPlus /> {t('menu.choose', 'Seç')} {totalQuantity > 0 && `(${totalQuantity})`}
            </button>
          ) : simpleQuantity === 0 ? (
            <button className={`btn btn-primary btn-sm ${styles.addBtn}`} onClick={handleAdd} id={`add-${item.id}`}>
              <FiPlus /> {t('menu.add', 'Ekle')}
            </button>
          ) : (
            <div className={styles.quantityControl}>
              <button className={styles.qBtn} onClick={handleDecrease} id={`decrease-${item.id}`}>
                <FiMinus size={14} />
              </button>
              <span className={styles.qty}>{simpleQuantity}</span>
              <button className={styles.qBtn} onClick={handleIncrease} id={`increase-${item.id}`}>
                <FiPlus size={14} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
