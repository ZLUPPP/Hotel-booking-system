import React, {useState, useEffect} from 'react';
import {Icon, money, Modal} from './ui';
import {api} from './api';
import {translate} from './i18n';
import './payment-modal.css';

export function PaymentModal({booking, user, onClose, onPay, busy}) {
  const [method, setMethod] = useState('card'); // 'card' | 'kaspi' | 'apple' | 'google'
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [clientError, setClientError] = useState('');
  const [paymentState, setPaymentState] = useState('idle'); // 'idle' | 'processing' | 'failed' | 'success'
  const [failureReason, setFailureReason] = useState('');

  // Отправка квитанции на основе данных аккаунта
  const [sendReceipt, setSendReceipt] = useState(true);
  const [accountEmail, setAccountEmail] = useState(user?.email || '');
  const [accountPhone, setAccountPhone] = useState('');
  const [useCustomContact, setUseCustomContact] = useState(false);
  const [customEmail, setCustomEmail] = useState('');
  const [customPhone, setCustomPhone] = useState('');

  // Загружаем актуальные данные профиля гостя
  useEffect(() => {
    try {
      const extras = JSON.parse(localStorage.getItem('qonaq.profile-details') || '{}');
      if (extras.phone) setAccountPhone(extras.phone);
    } catch {
      // ignore
    }

    if (!accountEmail) {
      api('/users/me')
        .then(profile => {
          if (profile?.email) setAccountEmail(profile.email);
        })
        .catch(() => {});
    }
  }, [accountEmail]);

  // Форматирование номера карты (16 цифр c пробелами)
  function handleCardNumber(e) {
    const val = e.target.value.replace(/\D/g, '').slice(0, 16);
    const formatted = val.match(/.{1,4}/g)?.join(' ') || val;
    setCardNumber(formatted);
    if (clientError) setClientError('');
  }

  // Форматирование срока действия (MM/YY)
  function handleExpiry(e) {
    let val = e.target.value.replace(/\D/g, '').slice(0, 4);
    if (val.length >= 3) {
      val = val.slice(0, 2) + '/' + val.slice(2);
    }
    setExpiry(val);
    if (clientError) setClientError('');
  }

  // CVV
  function handleCvv(e) {
    const val = e.target.value.replace(/\D/g, '').slice(0, 4);
    setCvv(val);
    if (clientError) setClientError('');
  }

  function fillPreset(type) {
    if (type === 'success') {
      setCardNumber('4400 1234 5678 9010');
      setExpiry('12/28');
      setCvv('123');
      setCardHolder(user?.full_name?.toUpperCase() || 'YERNAZAR SARSEMKHAN');
    } else {
      setCardNumber('4000 0000 0000 0002');
      setExpiry('01/21');
      setCvv('000');
      setCardHolder('DECLINED TEST');
    }
    setClientError('');
  }

  async function processPayment(outcome, failMsg) {
    setPaymentState('processing');
    setClientError('');

    try {
      const res = await onPay(outcome, method);
      if (res && res.payment && res.payment.status === 'failed') {
        setPaymentState('failed');
        setFailureReason(failMsg || 'Банк-эмитент отклонил операцию. Проверьте реквизиты карты, баланс или попробуйте другую карту.');
      } else if (res && res.payment && res.payment.status === 'succeeded') {
        setPaymentState('success');
      }
    } catch (err) {
      // Показываем настоящую причину, а не общую фразу: так видно, что ответил сервер.
      console.error('payment failed', err);
      setPaymentState('failed');
      setFailureReason(err?.message || 'Произошла ошибка при обработке платежа. Пожалуйста, повторите попытку.');
    }
  }

  function handleSubmit(e) {
    e?.preventDefault();
    setClientError('');

    if (method === 'kaspi' || method === 'apple' || method === 'google') {
      processPayment('succeeded');
      return;
    }

    // Проверка банковской карты
    const rawNumber = cardNumber.replace(/\s/g, '');
    if (rawNumber.length < 13) {
      setClientError('Введите корректный номер карты (от 13 до 16 цифр)');
      return;
    }
    if (expiry.length < 5) {
      setClientError('Укажите срок действия карты в формате MM/YY');
      return;
    }
    const [month, yearStr] = expiry.split('/').map(Number);
    if (!month || month < 1 || month > 12) {
      setClientError('Некорректный месяц срока действия карты');
      return;
    }
    if (!cvv || cvv.length < 3) {
      setClientError('Укажите корректный CVV/CVC код (3-4 цифры)');
      return;
    }

    const currentYear = new Date().getFullYear() % 100;
    const isExpired = yearStr < currentYear;

    let isDeclined = false;
    let declineMessage = '';

    if (isExpired) {
      isDeclined = true;
      declineMessage = 'Срок действия карты истёк. Операция отклонена банком.';
    } else if (cvv === '000') {
      isDeclined = true;
      declineMessage = 'Неверный CVV/CVC код. Банк отклонил платёж.';
    } else if (rawNumber.endsWith('0002') || rawNumber === '0000000000000000') {
      isDeclined = true;
      declineMessage = 'Карта заблокирована или на ней недостаточно средств. Повторите попытку с другой картой.';
    }

    if (isDeclined) {
      processPayment('failed', declineMessage);
    } else {
      processPayment('succeeded');
    }
  }

  const finalReceiptEmail = useCustomContact ? customEmail : (accountEmail || user?.email || translate('email аккаунта'));
  const finalReceiptPhone = useCustomContact ? customPhone : (accountPhone || translate('номер телефона аккаунта'));

  return (
    <Modal title={translate(paymentState === 'failed' ? 'Ошибка оплаты' : 'Оплата бронирования')} className="payment-dialog" onClose={onClose}>
      <div className="payment-modal-content">
        <div className="payment-summary-bar">
          <div>
            <span className="payment-summary-title">{translate('К оплате:')}</span>
            <strong className="payment-summary-price">{money(booking.total_amount, booking.currency)}</strong>
          </div>
          <span className="payment-booking-badge">{translate("Бронь #")}{booking.id.slice(0, 8)}</span>
        </div>

        {/* Экран ошибки платежа */}
        {paymentState === 'failed' && (
          <div className="payment-failed-screen">
            <div className="payment-failed-icon">✕</div>
            <h3>{translate('Платёж не удался')}</h3>
            <p className="payment-failed-desc">
              {translate(failureReason || 'Банк отклонил транзакцию. Деньги не были списаны.')}
            </p>
            <div className="payment-failed-info">
              <span>{translate('Статус бронирования:')}</span> <strong>{translate('Ожидает оплаты')}</strong>
            </div>
            <div className="payment-actions">
              <button
                type="button"
                className="btn-cancel"
                onClick={onClose}
              >
                {translate('Закрыть')}
              </button>
              <button
                type="button"
                className="btn-pay primary"
                onClick={() => {
                  setPaymentState('idle');
                  setClientError('');
                }}
              >
                🔄 {translate('Попробовать снова')}
              </button>
            </div>
          </div>
        )}

        {/* Экран успешной оплаты */}
        {paymentState === 'success' && (
          <div className="payment-success-screen">
            <div className="payment-success-icon">✓</div>
            <h3>{translate('Оплата прошла успешно!')}</h3>
            <p>{translate('Бронирование подтверждено. Номер зарезервирован за вами.')}</p>

            {sendReceipt && (
              <div className="receipt-sent-badge">
                <Icon name="check" size={16} />
                <span>
                  {translate('Квитанция и ваучер отправлены на')} <strong>{finalReceiptEmail}</strong>
                  {accountPhone || customPhone ? ` ${translate('и')} WhatsApp (${finalReceiptPhone})` : ''}.
                </span>
              </div>
            )}

            <div className="payment-actions">
              <button type="button" className="btn-pay primary" onClick={onClose}>
                {translate('Отлично, перейти к бронированиям')}
              </button>
            </div>
          </div>
        )}

        {/* Экран выбора способа оплаты */}
        {paymentState !== 'failed' && paymentState !== 'success' && (
          <>
            {/* Вкладки: Карта, Kaspi QR, Apple Pay, Google Pay */}
            <div className="payment-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={method === 'card'}
                className={`payment-tab ${method === 'card' ? 'active' : ''}`}
                onClick={() => { setMethod('card'); setClientError(''); }}
                disabled={busy || paymentState === 'processing'}
              >
                <span className="payment-tab-icon">💳</span>
                <span>{translate('Карта')}</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={method === 'kaspi'}
                className={`payment-tab ${method === 'kaspi' ? 'active' : ''}`}
                onClick={() => { setMethod('kaspi'); setClientError(''); }}
                disabled={busy || paymentState === 'processing'}
              >
                <span className="payment-tab-icon kaspi-badge">К</span>
                <span>Kaspi QR</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={method === 'apple'}
                className={`payment-tab ${method === 'apple' ? 'active' : ''}`}
                onClick={() => { setMethod('apple'); setClientError(''); }}
                disabled={busy || paymentState === 'processing'}
              >
                <span className="payment-tab-icon"></span>
                <span>Apple Pay</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={method === 'google'}
                className={`payment-tab ${method === 'google' ? 'active' : ''}`}
                onClick={() => { setMethod('google'); setClientError(''); }}
                disabled={busy || paymentState === 'processing'}
              >
                <span className="payment-tab-icon" style={{color: '#4285f4', fontWeight: 900}}>G</span>
                <span>Google Pay</span>
              </button>
            </div>

            {clientError && <div className="payment-alert" role="alert">{translate(clientError)}</div>}

            {/* Блок отправки квитанции сразу на данные аккаунта */}
            <div className="payment-receipt-box">
              <label className="check payment-receipt-toggle">
                <input
                  type="checkbox"
                  checked={sendReceipt}
                  onChange={e => setSendReceipt(e.target.checked)}
                />
                <span>{translate('Отправить квитанцию и ваучер на бронирование')}</span>
              </label>

              {sendReceipt && (
                <div className="receipt-account-info">
                  {!useCustomContact ? (
                    <div className="receipt-auto-details">
                      <div className="receipt-contact-row">
                        <Icon name="mail" size={15} />
                        <span>{translate('Email из аккаунта:')} <strong>{accountEmail || user?.email || translate('Загрузка…')}</strong></span>
                      </div>
                      {accountPhone && (
                        <div className="receipt-contact-row">
                          <Icon name="chat" size={15} />
                          <span>WhatsApp: <strong>{accountPhone}</strong></span>
                        </div>
                      )}
                      <button
                        type="button"
                        className="text-button receipt-change-btn"
                        onClick={() => setUseCustomContact(true)}
                      >
                        {translate('Указать другие контакты')}
                      </button>
                    </div>
                  ) : (
                    <div className="receipt-manual-inputs">
                      <input
                        type="email"
                        className="payment-receipt-input"
                        placeholder={translate('Email для квитанции')}
                        value={customEmail}
                        onChange={e => setCustomEmail(e.target.value)}
                      />
                      <input
                        type="tel"
                        className="payment-receipt-input"
                        placeholder="WhatsApp (+7 ...)"
                        value={customPhone}
                        onChange={e => setCustomPhone(e.target.value)}
                      />
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => setUseCustomContact(false)}
                      >
                        {translate('Использовать данные аккаунта')}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Способ 1: Банковская карта */}
            {method === 'card' && (
              <form className="payment-card-form" onSubmit={handleSubmit}>
                <div className="card-mockup">
                  <div className="card-mockup-top">
                    <span className="card-chip"></span>
                    <span className="card-brand-logo">VISA / Mastercard</span>
                  </div>
                  <div className="card-mockup-number">
                    {cardNumber || '•••• •••• •••• ••••'}
                  </div>
                  <div className="card-mockup-bottom">
                    <div className="card-mockup-holder">
                      <small>{translate('Владелец')}</small>
                      <span>{cardHolder || (user?.full_name ? user.full_name.toUpperCase() : translate('Имя владельца карты'))}</span>
                    </div>
                    <div className="card-mockup-exp">
                      <small>{translate('Срок')}</small>
                      <span>{expiry || 'MM/YY'}</span>
                    </div>
                  </div>
                </div>

                <div className="payment-presets">
                  <span>{translate('Быстрое заполнение для теста:')}</span>
                  <div className="payment-preset-buttons">
                    <button type="button" className="preset-btn success" onClick={() => fillPreset('success')}>
                      ✓ {translate('Успешная карта')}
                    </button>
                    <button type="button" className="preset-btn fail" onClick={() => fillPreset('fail')}>
                      ✕ {translate('Тестовый отказ')}
                    </button>
                  </div>
                </div>

                <label className="payment-field">
                  <span>{translate('Номер банковской карты')}</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="cc-number"
                    placeholder="0000 0000 0000 0000"
                    value={cardNumber}
                    onChange={handleCardNumber}
                    required
                    disabled={busy || paymentState === 'processing'}
                  />
                </label>

                <div className="payment-row">
                  <label className="payment-field">
                    <span>{translate('Срок действия')}</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="cc-exp"
                      placeholder="MM/YY"
                      value={expiry}
                      onChange={handleExpiry}
                      required
                      disabled={busy || paymentState === 'processing'}
                    />
                  </label>

                  <label className="payment-field">
                    <span>CVV / CVC</span>
                    <input
                      type="password"
                      inputMode="numeric"
                      autoComplete="cc-csc"
                      placeholder="•••"
                      maxLength={4}
                      value={cvv}
                      onChange={handleCvv}
                      required
                      disabled={busy || paymentState === 'processing'}
                    />
                  </label>
                </div>

                <label className="payment-field">
                  <span>{translate('Имя и фамилия владельца')}</span>
                  <input
                    type="text"
                    autoComplete="cc-name"
                    placeholder="IVAN IVANOV"
                    value={cardHolder}
                    onChange={e => setCardHolder(e.target.value.toUpperCase())}
                    required
                    disabled={busy || paymentState === 'processing'}
                  />
                </label>

                <div className="payment-footnote">
                  🔒 {translate('Безопасное TLS-соединение. Учебная симуляция: данные реальных карт не передаются.')}
                </div>

                <div className="payment-actions">
                  <button type="button" className="btn-cancel" onClick={onClose} disabled={busy || paymentState === 'processing'}>
                    {translate('Отмена')}
                  </button>
                  <button type="submit" className="btn-pay primary" disabled={busy || paymentState === 'processing'}>
                    {busy || paymentState === 'processing' ? translate('Обработка платежа…') : `${translate('Оплатить')} ${money(booking.total_amount, booking.currency)}`}
                  </button>
                </div>
              </form>
            )}

            {/* Способ 2: Kaspi QR */}
            {method === 'kaspi' && (
              <div className="payment-qr-view">
                <div className="kaspi-qr-header">
                  <span className="kaspi-red-badge">Kaspi.kz</span>
                  <h3>{translate('Оплата через Kaspi QR')}</h3>
                  <p>{translate('Отсканируйте QR-код в мобильном приложении Kaspi.kz для мгновенной оплаты')}</p>
                </div>

                <div className="kaspi-qr-box">
                  <div className="mock-qr-code">
                    <svg viewBox="0 0 100 100" width="160" height="160">
                      <rect x="0" y="0" width="100" height="100" fill="#ffffff" />
                      <rect x="10" y="10" width="25" height="25" fill="#e11c2a" rx="4"/>
                      <rect x="15" y="15" width="15" height="15" fill="#ffffff" rx="2"/>
                      <rect x="18" y="18" width="9" height="9" fill="#e11c2a"/>
                      <rect x="65" y="10" width="25" height="25" fill="#e11c2a" rx="4"/>
                      <rect x="70" y="15" width="15" height="15" fill="#ffffff" rx="2"/>
                      <rect x="73" y="18" width="9" height="9" fill="#e11c2a"/>
                      <rect x="10" y="65" width="25" height="25" fill="#e11c2a" rx="4"/>
                      <rect x="15" y="70" width="15" height="15" fill="#ffffff" rx="2"/>
                      <rect x="18" y="73" width="9" height="9" fill="#e11c2a"/>
                      <circle cx="48" cy="20" r="3" fill="#222"/>
                      <circle cx="40" cy="30" r="4" fill="#222"/>
                      <circle cx="55" cy="40" r="3" fill="#222"/>
                      <circle cx="45" cy="55" r="5" fill="#e11c2a"/>
                      <circle cx="70" cy="50" r="4" fill="#222"/>
                      <circle cx="80" cy="65" r="3" fill="#222"/>
                      <circle cx="50" cy="75" r="4" fill="#222"/>
                      <circle cx="68" cy="80" r="3" fill="#222"/>
                    </svg>
                    <span className="qr-scan-pulse"></span>
                  </div>
                  <span className="kaspi-amount">{money(booking.total_amount, booking.currency)}</span>
                </div>

                <p className="kaspi-instructions">
                  {translate('После сканирования подтвердите оплату в приложении')}
                </p>
                <div className="payment-actions">
                  <button type="button" className="btn-cancel" onClick={onClose} disabled={busy || paymentState === 'processing'}>
                    {translate('Отмена')}
                  </button>
                  <button type="button" className="btn-pay kaspi-btn" onClick={handleSubmit} disabled={busy || paymentState === 'processing'}>
                    {busy || paymentState === 'processing' ? translate('Подтверждение…') : translate('Подтвердить оплату в Kaspi')}
                  </button>
                </div>
              </div>
            )}

            {/* Способ 3: Apple Pay */}
            {method === 'apple' && (
              <div className="payment-fast-view">
                <div className="fast-pay-card">
                  <div className="apple-badge-big"> Pay</div>
                  <h3>{translate('Оплата через Apple Pay')}</h3>
                  <p>{translate('Подтвердите платеж с помощью Face ID или Touch ID на вашем устройстве Apple')}</p>
                  <div className="fast-pay-total">
                    <span>{translate('Сумма к оплате')}</span>
                    <strong>{money(booking.total_amount, booking.currency)}</strong>
                  </div>
                </div>

                <div className="payment-actions">
                  <button type="button" className="btn-cancel" onClick={onClose} disabled={busy || paymentState === 'processing'}>
                    {translate('Отмена')}
                  </button>
                  <button
                    type="button"
                    className="btn-pay apple-pay-btn"
                    onClick={handleSubmit}
                    disabled={busy || paymentState === 'processing'}
                  >
                    {busy || paymentState === 'processing' ? translate('Авторизация Face ID…') : translate(' Оплатить с Apple Pay')}
                  </button>
                </div>
              </div>
            )}

            {/* Способ 4: Google Pay */}
            {method === 'google' && (
              <div className="payment-fast-view">
                <div className="fast-pay-card">
                  <div className="google-badge-big">
                    <span style={{color: '#4285f4'}}>G</span> Pay
                  </div>
                  <h3>{translate('Оплата через Google Pay')}</h3>
                  <p>{translate('Быстрая оплата картой, привязанной к вашему Google Аккаунту')}</p>
                  <div className="fast-pay-total">
                    <span>{translate('Сумма к оплате')}</span>
                    <strong>{money(booking.total_amount, booking.currency)}</strong>
                  </div>
                </div>

                <div className="payment-actions">
                  <button type="button" className="btn-cancel" onClick={onClose} disabled={busy || paymentState === 'processing'}>
                    {translate('Отмена')}
                  </button>
                  <button
                    type="button"
                    className="btn-pay google-pay-btn"
                    onClick={handleSubmit}
                    disabled={busy || paymentState === 'processing'}
                  >
                    {busy || paymentState === 'processing' ? translate('Авторизация…') : translate('Оплатить через Google Pay')}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
