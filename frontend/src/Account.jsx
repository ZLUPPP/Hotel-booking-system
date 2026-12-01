import React, {useEffect, useState} from 'react';
import {dateLabel, Feedback, Icon, image} from './ui';
import {translate} from './i18n';

export function Account({mode, switchMode, onSubmit, onForgotPassword, onResetPassword, pending, error, draft, returnHome, resetToken}) {
  const [visibleFor, setVisibleFor] = useState(null);
  const [email, setEmail] = useState('');
  const [switched, setSwitched] = useState(false);
  const [flow, setFlow] = useState(resetToken ? 'reset' : 'auth');
  const [recoveryToken, setRecoveryToken] = useState(resetToken || '');
  const [resetLink, setResetLink] = useState('');
  const [localError, setLocalError] = useState('');
  const [localNotice, setLocalNotice] = useState('');
  const [recoveryBusy, setRecoveryBusy] = useState(false);
  const register = mode === 'register';
  const visible = visibleFor === mode;

  useEffect(() => {
    if (resetToken) {setRecoveryToken(resetToken); setFlow('reset');}
  }, [resetToken]);

  function changeMode(next) {
    if (next === mode) return;
    setSwitched(true);
    setVisibleFor(null);
    setFlow('auth'); setLocalError(''); setLocalNotice(''); setResetLink('');
    switchMode(next);
  }

  async function submitRecovery(event) {
    event.preventDefault();
    setRecoveryBusy(true); setLocalError(''); setLocalNotice('');
    const data = new FormData(event.currentTarget);
    try {
      if (flow === 'forgot') {
        const result = await onForgotPassword(String(data.get('email') || '').trim());
        setLocalNotice(translate('Если аккаунт с такой почтой существует, инструкции отправлены.'));
        setResetLink(result.reset_url || '');
      } else {
        const password = String(data.get('new_password') || '');
        if (password !== String(data.get('confirm_password') || '')) throw new Error(translate('Новые пароли не совпадают.'));
        await onResetPassword({token: recoveryToken, new_password: password});
        window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash}`);
        setLocalNotice(translate('Пароль обновлён. Теперь войдите с новым паролем.'));
        setFlow('auth'); setRecoveryToken(''); switchMode('login');
      }
    } catch (err) {setLocalError(err.message);}
    finally {setRecoveryBusy(false);}
  }

  return <main id="main" className="container auth-page">
    <div className="auth-card">
      <figure className="auth-photo">
        <img src={image('room-suite')} alt="Гостиничный номер с тёплым освещением" width="900" height="700"/>
        <figcaption><Icon name="mark" size={30}/><span>Qonaq Hotel</span></figcaption>
      </figure>
      <div className="auth-content">
        {flow === 'auth' && <a className="back-link" href="#top" onClick={returnHome}><Icon name="left" size={17}/> {translate('На главную')}</a>}
        {flow === 'auth' ? <><div className="auth-modes" data-register={register} role="group" aria-label={translate('Действие с аккаунтом')}>
          <button type="button" disabled={pending} aria-pressed={!register} onClick={() => changeMode('login')}>{translate('Вход')}</button>
          <button type="button" disabled={pending} aria-pressed={register} onClick={() => changeMode('register')}>{translate('Регистрация')}</button>
        </div>
        <div key={mode} className="auth-mode-content" data-switched={switched}>
          <h1>{translate(register ? 'Создайте аккаунт' : 'Вход в аккаунт')}</h1>
          <p>{translate(draft ? 'Продолжите оформление бронирования.' :
            register ? 'Управляйте бронированиями и сохраняйте детали поездок.' : 'Войдите, чтобы посмотреть свои бронирования.')}</p>
          {draft && <div className="auth-stay">
            <Icon name="calendar" size={20}/>
            <div><strong>Номер {draft.room.number}</strong>
              <span>{dateLabel(draft.dates.check_in)} — {dateLabel(draft.dates.check_out)}</span></div>
          </div>}
          <Feedback error={error} notice={localNotice}/>
          <form className="account-form auth-form" onSubmit={onSubmit} aria-busy={pending}>
            {register && <label htmlFor="account-name">{translate('Имя и фамилия')}
              <span className="auth-input"><Icon name="guests" size={18}/>
                <input id="account-name" name="full_name" autoComplete="name" maxLength={200} required/></span>
            </label>}
            <label htmlFor="account-email">{translate('Электронная почта')}
              <span className="auth-input"><Icon name="mail" size={18}/>
                <input id="account-email" name="email" type="email" autoComplete="username" maxLength={254}
                  placeholder="name@example.com" value={email} onChange={event => setEmail(event.target.value)} required/></span>
            </label>
            <div className="auth-password">
              <label htmlFor="account-password">{translate('Пароль')}</label>
              <div className="auth-input password-field">
                <Icon name="lock" size={18}/>
                <input id="account-password" name="password" type={visible ? 'text' : 'password'}
                  autoComplete={register ? 'new-password' : 'current-password'}
                  aria-describedby={register ? 'password-help' : undefined} minLength={register ? 8 : 1} maxLength={128} required/>
                <button type="button" className="icon-button" aria-label={translate(visible ? 'Скрыть пароль' : 'Показать пароль')}
                  onClick={() => setVisibleFor(visible ? null : mode)}><Icon name={visible ? 'eyeOff' : 'eye'}/></button>
              </div>
              {register && <small id="password-help">{translate('Не менее 8 символов')}</small>}
              {!register && <button type="button" className="text-button forgot-password-link" onClick={() => {setFlow('forgot'); setLocalError(''); setLocalNotice(''); setResetLink('');}}>{translate('Забыли пароль?')}</button>}
            </div>
            <button className="primary auth-submit" disabled={pending}>
              {translate(pending ? 'Подождите…' : register ? 'Создать аккаунт' : 'Войти')}<Icon name="arrow" size={18}/>
            </button>
          </form>
        </div></> : <div className="auth-mode-content auth-recovery-content">
          <button type="button" className="back-link recovery-back" onClick={() => {setFlow('auth'); setLocalError(''); setLocalNotice('');}}><Icon name="left" size={17}/>{translate('Вернуться ко входу')}</button>
          <h1>{translate(flow === 'forgot' ? 'Восстановление пароля' : 'Создайте новый пароль')}</h1>
          <p>{translate(flow === 'forgot' ? 'Укажите почту аккаунта — мы отправим ссылку для сброса пароля.' : 'Придумайте новый пароль длиной не менее 8 символов.')}</p>
          <Feedback error={localError} notice={localNotice}/>
          {flow === 'forgot' ? <form className="account-form auth-form" onSubmit={submitRecovery} aria-busy={recoveryBusy}>
            <label>{translate('Электронная почта')}<span className="auth-input"><Icon name="mail" size={18}/><input name="email" type="email" autoComplete="email" maxLength={254} placeholder="name@example.com" value={email} onChange={event => setEmail(event.target.value)} required/></span></label>
            <button className="primary auth-submit" disabled={recoveryBusy}>{translate(recoveryBusy ? 'Подождите…' : 'Отправить ссылку')}</button>
            {resetLink && <a className="recovery-local-link" href={resetLink}>{translate('Открыть локальную ссылку восстановления')}</a>}
          </form> : <form className="account-form auth-form" onSubmit={submitRecovery}>
            <label>{translate('Новый пароль')}<input name="new_password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required/></label>
            <label>{translate('Повторите новый пароль')}<input name="confirm_password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required/></label>
            <button className="primary auth-submit" disabled={recoveryBusy}>{translate(recoveryBusy ? 'Подождите…' : 'Сохранить новый пароль')}</button>
          </form>}
        </div>}
      </div>
    </div>
  </main>;
}
