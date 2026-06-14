import { Order, getAllUsers, Reservation } from './firestore';

interface EmailPayload {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export async function sendEmail(payload: EmailPayload): Promise<boolean> {
  try {
    const res = await fetch('/api/send-email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    return data.success;
  } catch (error) {
    console.error('Email sending helper error:', error);
    return false;
  }
}

const STATUS_LABELS: Record<Order['status'], string> = {
  pending: 'Onay Bekleniyor ⏳',
  approved: 'Onaylandı ✅',
  preparing: 'Hazırlanıyor 👨‍🍳',
  ready: 'Hazır 🔔',
  delivered: 'Teslim Edildi 🚗',
  cancelled: 'İptal Edildi ❌',
};

const ORDER_TYPE_LABELS: Record<Order['orderType'], string> = {
  takeaway: 'Gel-Al 🏃',
  table: 'Masaya Servis 🪑',
  delivery: 'Teslimat 🚗',
};

function getEmailStyles() {
  return `
    body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; background-color: #f7f9fa; color: #333333; margin: 0; padding: 0; }
    .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 10px rgba(0,0,0,0.05); border: 1px solid #e1e8ed; }
    .header { background: linear-gradient(135deg, #ff6b35, #e0531c); padding: 32px 24px; text-align: center; color: #ffffff; }
    .header h1 { margin: 0; font-size: 24px; font-weight: 800; }
    .header p { margin: 8px 0 0; opacity: 0.9; font-size: 14px; }
    .content { padding: 32px 24px; }
    .status-alert { background-color: #fff9f6; border-left: 4px solid #ff6b35; padding: 16px; border-radius: 4px; margin-bottom: 24px; font-weight: 600; color: #e0531c; display: flex; align-items: center; justify-content: space-between; }
    .order-details { margin-bottom: 24px; }
    .detail-table { width: 100%; border-collapse: collapse; margin-top: 12px; }
    .detail-table th, .detail-table td { text-align: left; padding: 12px; border-bottom: 1px solid #edf2f7; }
    .detail-table th { background-color: #f8fafc; color: #475569; font-weight: 600; font-size: 13px; }
    .detail-table td { font-size: 14px; }
    .total-row { font-weight: 700; background-color: #fffaf8; }
    .total-row td { border-top: 2px solid #ff6b35; color: #ff6b35; font-size: 16px; }
    .info-section { background-color: #f8fafc; padding: 16px; border-radius: 6px; border: 1px solid #e2e8f0; margin-bottom: 24px; }
    .info-title { font-size: 12px; font-weight: 700; color: #64748b; text-transform: uppercase; margin-bottom: 8px; }
    .info-content { font-size: 14px; color: #334155; line-height: 1.5; }
    .footer { text-align: center; padding: 24px; font-size: 12px; color: #94a3b8; border-top: 1px solid #edf2f7; background-color: #f8fafc; }
    .btn { display: inline-block; background-color: #ff6b35; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: 600; font-size: 14px; margin-top: 16px; text-align: center; }
    .btn:hover { background-color: #e0531c; }
  `;
}

function buildOrderItemsHtml(items: any[]) {
  return items.map(item => `
    <tr>
      <td>
        <div style="font-weight: 600;">${item.name}</div>
        ${item.portionName ? `<div style="font-size: 12px; color: #64748b;">Porsiyon: ${item.portionName}</div>` : ''}
        ${item.selectedTags && item.selectedTags.length > 0 ? `
          <div style="font-size: 11px; color: #64748b; margin-top: 4px;">
            ${item.selectedTags.map((t: any) => t.tagName).join(', ')}
          </div>
        ` : ''}
        ${item.note ? `<div style="font-size: 11px; color: #f59e0b; margin-top: 4px;">📝 ${item.note}</div>` : ''}
      </td>
      <td style="text-align: center;">${item.quantity}</td>
      <td style="text-align: right; font-weight: 600;">₺${(item.price * item.quantity).toFixed(2)}</td>
    </tr>
  `).join('');
}

export async function sendOrderCreatedEmail(order: Order): Promise<void> {
  // 1. Send Email to the Customer
  const customerSubject = `Siparişiniz Alındı! 🛒 - Sipariş ID: #${order.id?.slice(-6) || ''}`;
  const customerHtml = `
    <!DOCTYPE html>
    <html>
      <head>
        <style>${getEmailStyles()}</style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Siparişiniz Alındı!</h1>
            <p>Lezzetli yemeklerimiz hazırlanmak üzere sıraya alındı.</p>
          </div>
          <div class="content">
            <div class="status-alert">
              <span>Sipariş Durumu:</span>
              <span style="font-size: 16px;">${STATUS_LABELS[order.status]}</span>
            </div>

            <div class="info-section">
              <div class="info-title">Teslimat Bilgileri</div>
              <div class="info-content">
                <strong>Alıcı:</strong> ${order.userName}<br/>
                <strong>Telefon:</strong> ${order.userPhone || 'Belirtilmedi'}<br/>
                <strong>Teslimat Türü:</strong> ${ORDER_TYPE_LABELS[order.orderType]}<br/>
                ${order.tableNo ? `<strong>Masa Numarası:</strong> Masa ${order.tableNo}<br/>` : ''}
                ${order.deliveryAddress ? `<strong>Adres:</strong> ${order.deliveryAddress}<br/>` : ''}
                ${order.paymentType ? `<strong>Ödeme Türü:</strong> ${order.paymentType}<br/>` : ''}
                ${order.note ? `<strong>Sipariş Notu:</strong> ${order.note}<br/>` : ''}
              </div>
            </div>

            <div class="order-details">
              <h3 style="margin-bottom: 8px;">Sipariş Özeti</h3>
              <table class="detail-table">
                <thead>
                  <tr>
                    <th>Ürün</th>
                    <th style="text-align: center; width: 60px;">Adet</th>
                    <th style="text-align: right; width: 90px;">Tutar</th>
                  </tr>
                </thead>
                <tbody>
                  ${buildOrderItemsHtml(order.items)}
                  <tr class="total-row">
                    <td colspan="2">Toplam</td>
                    <td style="text-align: right;">₺${order.total.toFixed(2)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div style="text-align: center;">
              <a href="${process.env.NEXT_PUBLIC_SITE_URL || window.location.origin}/orders" class="btn">Siparişi Takip Et</a>
            </div>
          </div>
          <div class="footer">
            Bu mail otomatik olarak gönderilmiştir. Lütfen cevaplamayınız.
          </div>
        </div>
      </body>
    </html>
  `;

  const customerText = `Siparişiniz Alındı!\n\nSayın ${order.userName}, siparişiniz başarıyla alındı ve onay bekleniyor.\n\nSipariş Detayı:\nToplam Tutar: ₺${order.total.toFixed(2)}\nSipariş Türü: ${ORDER_TYPE_LABELS[order.orderType]}`;

  await sendEmail({
    to: order.userEmail,
    subject: customerSubject,
    html: customerHtml,
    text: customerText,
  });

  // 2. Send Email to Admin Accounts
  try {
    const users = await getAllUsers();
    const adminUsers = users.filter((u: any) => u.role === 'admin');
    
    if (adminUsers.length > 0) {
      const adminEmails = adminUsers.map((a: any) => a.email).filter(Boolean);
      const adminSubject = `🚨 Yeni Sipariş Alındı! - Toplam: ₺${order.total.toFixed(2)}`;
      const adminHtml = `
        <!DOCTYPE html>
        <html>
          <head>
            <style>${getEmailStyles()}</style>
          </head>
          <body>
            <div class="container">
              <div class="header" style="background: linear-gradient(135deg, #1e293b, #0f172a);">
                <h1>Yeni Sipariş Geldi!</h1>
                <p>Onay bekleyen yeni bir siparişiniz var.</p>
              </div>
              <div class="content">
                <div class="info-section">
                  <div class="info-title">Müşteri Bilgileri</div>
                  <div class="info-content">
                    <strong>Adı:</strong> ${order.userName}<br/>
                    <strong>Email:</strong> ${order.userEmail}<br/>
                    <strong>Telefon:</strong> ${order.userPhone || 'Belirtilmedi'}<br/>
                    <strong>Tür:</strong> ${ORDER_TYPE_LABELS[order.orderType]}<br/>
                    ${order.tableNo ? `<strong>Masa Numarası:</strong> Masa ${order.tableNo}<br/>` : ''}
                    ${order.deliveryAddress ? `<strong>Adres:</strong> ${order.deliveryAddress}<br/>` : ''}
                    ${order.paymentType ? `<strong>Ödeme Türü:</strong> ${order.paymentType}<br/>` : ''}
                    ${order.note ? `<strong>Sipariş Notu:</strong> ${order.note}<br/>` : ''}
                  </div>
                </div>

                <div class="order-details">
                  <h3 style="margin-bottom: 8px;">Sipariş Detayı</h3>
                  <table class="detail-table">
                    <thead>
                      <tr>
                        <th>Ürün</th>
                        <th style="text-align: center; width: 60px;">Adet</th>
                        <th style="text-align: right; width: 90px;">Tutar</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${buildOrderItemsHtml(order.items)}
                      <tr class="total-row">
                        <td colspan="2">Toplam</td>
                        <td style="text-align: right;">₺${order.total.toFixed(2)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div style="text-align: center;">
                  <a href="${process.env.NEXT_PUBLIC_SITE_URL || window.location.origin}/admin/orders" class="btn" style="background-color: #1e293b;">Siparişleri Yönet</a>
                </div>
              </div>
              <div class="footer">
                Yönetim Paneli Bildirimi.
              </div>
            </div>
          </body>
        </html>
      `;

      const adminText = `Yeni Sipariş Geldi!\n\nMüşteri: ${order.userName}\nToplam Tutar: ₺${order.total.toFixed(2)}\nSipariş Türü: ${ORDER_TYPE_LABELS[order.orderType]}`;

      for (const email of adminEmails) {
        await sendEmail({
          to: email,
          subject: adminSubject,
          html: adminHtml,
          text: adminText,
        });
      }
    }
  } catch (err) {
    console.error('Error sending admin notification emails:', err);
  }
}

export async function sendOrderStatusUpdatedEmail(order: Order): Promise<void> {
  const subject = `Siparişiniz Güncellendi! 🔔 - Durum: ${STATUS_LABELS[order.status]}`;
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <style>${getEmailStyles()}</style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Sipariş Güncellemesi</h1>
            <p>Siparişinizin durumunda değişiklik yapıldı.</p>
          </div>
          <div class="content">
            <div class="status-alert" style="background-color: #f0fdf4; border-left-color: #22c55e; color: #15803d;">
              <span>Yeni Sipariş Durumu:</span>
              <span style="font-size: 16px;">${STATUS_LABELS[order.status]}</span>
            </div>

            <p>Sayın <strong>${order.userName}</strong>,</p>
            <p>Siparişiniz restoranımız tarafından güncellendi. Detayları aşağıda bulabilirsiniz:</p>

            <div class="info-section">
              <div class="info-title">Sipariş Bilgileri</div>
              <div class="info-content">
                <strong>Sipariş ID:</strong> #${order.id?.slice(-6) || ''}<br/>
                <strong>Teslimat Türü:</strong> ${ORDER_TYPE_LABELS[order.orderType]}<br/>
                ${order.tableNo ? `<strong>Masa Numarası:</strong> Masa ${order.tableNo}<br/>` : ''}
                ${order.deliveryAddress ? `<strong>Adres:</strong> ${order.deliveryAddress}<br/>` : ''}
                ${order.paymentType ? `<strong>Ödeme Türü:</strong> ${order.paymentType}<br/>` : ''}
              </div>
            </div>

            <div class="order-details">
              <h3 style="margin-bottom: 8px;">Sipariş Özeti</h3>
              <table class="detail-table">
                <thead>
                  <tr>
                    <th>Ürün</th>
                    <th style="text-align: center; width: 60px;">Adet</th>
                    <th style="text-align: right; width: 90px;">Tutar</th>
                  </tr>
                </thead>
                <tbody>
                  ${buildOrderItemsHtml(order.items)}
                  <tr class="total-row">
                    <td colspan="2">Toplam</td>
                    <td style="text-align: right;">₺${order.total.toFixed(2)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div style="text-align: center;">
              <a href="${process.env.NEXT_PUBLIC_SITE_URL || window.location.origin}/orders" class="btn">Sipariş Detaylarını Gör</a>
            </div>
          </div>
          <div class="footer">
            Bu mail otomatik olarak gönderilmiştir. Lütfen cevaplamayınız.
          </div>
        </div>
      </body>
    </html>
  `;

  const text = `Siparişiniz Güncellendi!\n\nSayın ${order.userName}, siparişinizin durumu güncellendi: ${STATUS_LABELS[order.status]}.\n\nToplam: ₺${order.total.toFixed(2)}`;

  await sendEmail({
    to: order.userEmail,
    subject: subject,
    html: html,
    text: text,
  });
}

const RESERVATION_STATUS_LABELS: Record<NonNullable<Reservation['status']>, string> = {
  pending: 'Onay Bekleniyor ⏳',
  approved: 'Onaylandı ✅',
  rejected: 'Reddedildi ❌',
  completed: 'Tamamlandı 🍽️',
  cancelled: 'İptal Edildi 🚫',
};

export async function sendReservationCreatedEmail(resv: Reservation): Promise<void> {
  // 1. Müşteriye mail gönder
  const customerSubject = `Rezervasyon Talebiniz Alındı! 📅 - ${resv.date} ${resv.time}`;
  const customerHtml = `
    <!DOCTYPE html>
    <html>
      <head>
        <style>${getEmailStyles()}</style>
      </head>
      <body>
        <div class="container">
          <div class="header" style="background: linear-gradient(135deg, #1e3a8a, #3b82f6);">
            <h1>Rezervasyon Talebi</h1>
            <p>Masa rezervasyon talebiniz başarıyla alındı.</p>
          </div>
          <div class="content">
            <div class="status-alert" style="background-color: #eff6ff; border-left-color: #3b82f6; color: #1e3a8a;">
              <span>Rezervasyon Durumu:</span>
              <span style="font-size: 16px;">Onay Bekliyor ⏳</span>
            </div>

            <div class="info-section">
              <div class="info-title">Rezervasyon Bilgileri</div>
              <div class="info-content">
                <strong>İsim:</strong> ${resv.name}<br/>
                <strong>Telefon:</strong> ${resv.phone}<br/>
                <strong>Tarih:</strong> ${resv.date}<br/>
                <strong>Saat:</strong> ${resv.time}<br/>
                <strong>Kişi Sayısı:</strong> ${resv.guests} Kişi<br/>
                ${resv.note ? `<strong>Not:</strong> ${resv.note}<br/>` : ''}
              </div>
            </div>

            <p>Talebiniz restoran yetkililerimiz tarafından en kısa sürede incelenecek ve onaylandığında size bildirim e-postası gönderilecektir.</p>
          </div>
          <div class="footer">
            Bu mail otomatik olarak gönderilmiştir. Lütfen cevaplamayınız.
          </div>
        </div>
      </body>
    </html>
  `;

  const customerText = `Rezervasyon Talebiniz Alındı!\n\nSayın ${resv.name}, ${resv.date} günü saat ${resv.time} için yaptığınız ${resv.guests} kişilik rezervasyon talebi alınmıştır ve onay beklemektedir.`;

  await sendEmail({
    to: resv.email,
    subject: customerSubject,
    html: customerHtml,
    text: customerText,
  });

  // 2. Admin hesaplarına mail gönder
  try {
    const users = await getAllUsers();
    const adminUsers = users.filter((u: any) => u.role === 'admin');
    
    if (adminUsers.length > 0) {
      const adminEmails = adminUsers.map((a: any) => a.email).filter(Boolean);
      const adminSubject = `🚨 Yeni Rezervasyon Talebi! - ${resv.name}`;
      const adminHtml = `
        <!DOCTYPE html>
        <html>
          <head>
            <style>${getEmailStyles()}</style>
          </head>
          <body>
            <div class="container">
              <div class="header" style="background: linear-gradient(135deg, #1e293b, #0f172a);">
                <h1>Yeni Rezervasyon Talebi!</h1>
                <p>Onay bekleyen yeni bir masa rezervasyonu var.</p>
              </div>
              <div class="content">
                <div class="info-section">
                  <div class="info-title">Rezervasyon Detayları</div>
                  <div class="info-content">
                    <strong>Müşteri:</strong> ${resv.name}<br/>
                    <strong>Telefon:</strong> ${resv.phone}<br/>
                    <strong>Email:</strong> ${resv.email}<br/>
                    <strong>Tarih:</strong> ${resv.date}<br/>
                    <strong>Saat:</strong> ${resv.time}<br/>
                    <strong>Kişi:</strong> ${resv.guests} Kişi<br/>
                    ${resv.note ? `<strong>Not:</strong> ${resv.note}<br/>` : ''}
                  </div>
                </div>
                <div style="text-align: center;">
                  <a href="${process.env.NEXT_PUBLIC_SITE_URL || 'https://onlinesites-8e097.web.app'}/admin/reservations" class="btn" style="background-color: #1e293b; color: #ffffff; text-decoration: none;">Rezervasyonları Yönet</a>
                </div>
              </div>
            </div>
          </body>
        </html>
      `;

      const adminText = `Yeni Rezervasyon Talebi!\n\nMüşteri: ${resv.name}\nTarih: ${resv.date}\nSaat: ${resv.time}\nKişi Sayısı: ${resv.guests}`;

      for (const email of adminEmails) {
        await sendEmail({
          to: email,
          subject: adminSubject,
          html: adminHtml,
          text: adminText,
        });
      }
    }
  } catch (err) {
    console.error('Error sending admin notification emails for reservation:', err);
  }
}

export async function sendReservationStatusUpdatedEmail(resv: Reservation): Promise<void> {
  const statusLabel = RESERVATION_STATUS_LABELS[resv.status] || resv.status;
  const subject = `Rezervasyonunuz Güncellendi! 🔔 - Durum: ${statusLabel}`;
  
  // Duruma özel renk kodları
  let themeColor = '#1e3a8a';
  let alertBg = '#eff6ff';
  let alertBorderColor = '#3b82f6';
  let alertTextColor = '#1e3a8a';

  if (resv.status === 'approved') {
    themeColor = '#16a34a';
    alertBg = '#f0fdf4';
    alertBorderColor = '#22c55e';
    alertTextColor = '#15803d';
  } else if (resv.status === 'rejected' || resv.status === 'cancelled') {
    themeColor = '#dc2626';
    alertBg = '#fef2f2';
    alertBorderColor = '#ef4444';
    alertTextColor = '#b91c1c';
  }

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <style>${getEmailStyles()}</style>
      </head>
      <body>
        <div class="container">
          <div class="header" style="background: linear-gradient(135deg, ${themeColor}, #3b82f6);">
            <h1>Rezervasyon Durumu</h1>
            <p>Masa rezervasyonunuzun durumunda güncelleme yapıldı.</p>
          </div>
          <div class="content">
            <div class="status-alert" style="background-color: ${alertBg}; border-left-color: ${alertBorderColor}; color: ${alertTextColor};">
              <span>Yeni Rezervasyon Durumu:</span>
              <span style="font-size: 16px;">${statusLabel}</span>
            </div>

            <p>Sayın <strong>${resv.name}</strong>,</p>
            <p>Rezervasyonunuzun son durumu aşağıdaki gibidir:</p>

            <div class="info-section">
              <div class="info-title">Rezervasyon Bilgileri</div>
              <div class="info-content">
                <strong>Tarih:</strong> ${resv.date}<br/>
                <strong>Saat:</strong> ${resv.time}<br/>
                <strong>Kişi Sayısı:</strong> ${resv.guests} Kişi<br/>
                ${resv.tableNo ? `<strong>Atanan Masa:</strong> Masa ${resv.tableNo}<br/>` : ''}
                ${resv.note ? `<strong>Notunuz:</strong> ${resv.note}<br/>` : ''}
              </div>
            </div>

            ${resv.status === 'approved' ? `
              <p>Masanız sizin için rezerve edilmiştir. Rezervasyon saatinde sizi aramızda görmekten mutluluk duyacağız.</p>
            ` : ''}
            ${resv.status === 'rejected' ? `
              <p>Maalesef şu anki doluluk nedeniyle rezervasyon talebinizi onaylayamıyoruz. Başka bir gün veya saat için yeniden talep oluşturabilirsiniz.</p>
            ` : ''}
          </div>
          <div class="footer">
            Bu mail otomatik olarak gönderilmiştir. Lütfen cevaplamayınız.
          </div>
        </div>
      </body>
    </html>
  `;

  const text = `Rezervasyonunuz Güncellendi!\n\nSayın ${resv.name}, rezervasyonunuzun durumu güncellendi: ${statusLabel}.\n\nTarih: ${resv.date}\nSaat: ${resv.time}\nKişi Sayısı: ${resv.guests}${resv.tableNo ? `\nMasa: ${resv.tableNo}` : ''}`;

  await sendEmail({
    to: resv.email,
    subject: subject,
    html: html,
    text: text,
  });
}

export async function sendZReportEmail(adminEmail: string, zData: any): Promise<boolean> {
  const subject = `📊 Gün Sonu Z Raporu - Rapor No: ${zData.id} - ${zData.date}`;
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <style>\${getEmailStyles()}</style>
      </head>
      <body>
        <div class="container">
          <div class="header" style="background: linear-gradient(135deg, #1e293b, #334155);">
            <h1>Gün Sonu Z Raporu</h1>
            <p>Rapor Numarası: \${zData.id}</p>
          </div>
          <div class="content">
            <div class="status-alert" style="background-color: #f8fafc; border-left-color: #64748b; color: #334155;">
              <span>Kasa Durumu:</span>
              <span style="font-size: 16px; font-weight: bold;">KAPALI 📊</span>
            </div>

            <div class="info-section">
              <div class="info-title">Rapor Detayları</div>
              <div class="info-content">
                <strong>Tarih / Saat:</strong> \${zData.date} \${zData.time}<br/>
                <strong>Toplam Sipariş:</strong> \${zData.orderCount} Adet<br/>
                <strong>İptal Edilenler:</strong> \${zData.cancelledCount} Adet
              </div>
            </div>

            <div class="order-details">
              <h3 style="margin-bottom: 8px;">Finansal Özet</h3>
              <table class="detail-table">
                <thead>
                  <tr>
                    <th>Ödeme Yöntemi</th>
                    <th style="text-align: right; width: 120px;">Tutar</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>💵 Nakit Satış</td>
                    <td style="text-align: right; font-weight: 600;">₺\${zData.cashTotal.toFixed(2)}</td>
                  </tr>
                  <tr>
                    <td>💳 Kart Satış</td>
                    <td style="text-align: right; font-weight: 600;">₺\${zData.cardTotal.toFixed(2)}</td>
                  </tr>
                  <tr class="total-row">
                    <td>NET CİRO (Toplam Satış)</td>
                    <td style="text-align: right;">₺\${zData.grandTotal.toFixed(2)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div class="order-details" style="margin-top: 24px;">
              <h3 style="margin-bottom: 8px;">KDV Dağılımı</h3>
              <table class="detail-table">
                <thead>
                  <tr>
                    <th>KDV Oranı</th>
                    <th style="text-align: right; width: 120px;">KDV Tutarı</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>%1 KDV Dilimi</td>
                    <td style="text-align: right; font-weight: 600;">₺\${zData.vat1Total.toFixed(2)}</td>
                  </tr>
                  <tr>
                    <td>%10 KDV Dilimi</td>
                    <td style="text-align: right; font-weight: 600;">₺\${zData.vat10Total.toFixed(2)}</td>
                  </tr>
                  <tr>
                    <td>%20 KDV Dilimi</td>
                    <td style="text-align: right; font-weight: 600;">₺\${zData.vat20Total.toFixed(2)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <div class="footer">
            Bu rapor YILDIZHANPOS tarafından otomatik oluşturulmuştur.
          </div>
        </div>
      </body>
    </html>
  `;

  const text = `Gün Sonu Z Raporu\\n\\nNakit Satış: ₺\${zData.cashTotal.toFixed(2)}\\nKart Satış: ₺\${zData.cardTotal.toFixed(2)}\\nNet Ciro: ₺\${zData.grandTotal.toFixed(2)}`;

  return await sendEmail({
    to: adminEmail,
    subject: subject,
    html: html,
    text: text,
  });
}
