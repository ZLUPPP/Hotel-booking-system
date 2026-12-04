import React, {useEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {api, hasToken, setToken} from './api';
import {Account} from './Account';
import {Admin} from './Admin';
import {Dashboard, emptyPage, pageSize} from './Dashboard';
import {BookingDialog, Home} from './Home';
import {roomSearchParams, stayQuery} from './roomSearch';
import {Brand, Icon, today} from './ui';
import {currentLanguage, languages, translate} from './i18n';
import './style.css';
import './hotel.css';
import './interactions.css';
import './language-flags.css';

const flags = {
  ru: <>
    <rect width="24" height="8" fill="#ffffff"/>
    <rect y="8" width="24" height="8" fill="#0039a6"/>
    <rect y="16" width="24" height="8" fill="#d52b1e"/>
  </>,
  en: <>
    <rect width="24" height="24" fill="#012169"/>
    <path d="M0 0l24 24M24 0L0 24" stroke="#ffffff" strokeWidth="4"/>
    <path d="M0 0l24 24M24 0L0 24" stroke="#c8102e" strokeWidth="1.6"/>
    <path d="M12 0v24M0 12h24" stroke="#ffffff" strokeWidth="6"/>
    <path d="M12 0v24M0 12h24" stroke="#c8102e" strokeWidth="3.6"/>
  </>,
  kk: <>
    <rect width="24" height="24" fill="#00afca"/>
    <circle cx="12" cy="11" r="4" fill="#fec50c"/>
    <circle cx="12" cy="11" r="5.8" fill="none" stroke="#fec50c" strokeWidth="1.2" strokeDasharray="1.2 1.4"/>
    <path d="M7 19c3 1.3 7 1.3 10 0" stroke="#fec50c" strokeWidth="1.2" fill="none" strokeLinecap="round"/>
  </>,
};

function LanguageSwitch({value, onChange}) {
  return <div className="language-flags" role="group" aria-label={translate('Язык')}>
    {languages.map(language => <button key={language.value} type="button" className="flag-button"
      aria-pressed={value === language.value} aria-label={language.label} title={language.label}
      onClick={() => onChange(language.value)}>
      <svg viewBox="0 0 24 24" aria-hidden="true">{flags[language.value]}</svg>
    </button>)}
  </div>;
}

function AccountMenu({user, pending, onProfile, onAdmin, onLogout}) {
  const menu = useRef(null);
  useEffect(() => {
    const dismiss = event => {
      if (!menu.current?.contains(event.target)) close();
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, []);

  function close() {
    if (menu.current) menu.current.open = false;
  }

  return <details className="account-menu" ref={menu}
    onBlur={event => {if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) close();}}
    onKeyDown={event => {
      if (event.key !== 'Escape' || !menu.current.open) return;
      event.preventDefault();
      close();
      menu.current.querySelector('summary').focus();
    }}>
    <summary className="header-account"><Icon name="guests" size={18}/><span>{user.full_name}</span><Icon name="down" size={15}/></summary>
    <div className="account-menu-panel">
      {user.role === 'admin' && <button disabled={pending} onClick={() => {close(); onAdmin();}}><Icon name="sliders" size={16}/>{translate('Управление отелем')}</button>}
      <button disabled={pending} onClick={() => {close(); onProfile();}}>{translate('Профиль')}</button>
      <button disabled={pending} onClick={() => {close(); onLogout();}}>{translate('Выйти')}</button>
    </div>
  </details>;
}

function App() {
  const [, setDisplayVersion] = useState(0);
  const [favoriteIds, setFavoriteIds] = useState(() => {
    try { return JSON.parse(localStorage.getItem('qonaq.favorite-rooms') || '[]'); } catch { return []; }
  });
  const [user, setUser] = useState(null);
  const [resetToken] = useState(() => new URLSearchParams(window.location.search).get('reset_token') || '');
  const [restoringSession, setRestoringSession] = useState(hasToken);
  const [view, setView] = useState(() => resetToken ? 'auth' : 'home');
  const [mode, setMode] = useState('login');
  const [filters, setFilters] = useState({check_in: '', check_out: '', capacity: '2', room_type: '', min_price: '', max_price: ''});
  const [catalog, setCatalog] = useState(emptyPage);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState('');
  const [searchResult, setSearchResult] = useState(null);
  const [preferredRoom, setPreferredRoom] = useState(null);
  const [draft, setDraft] = useState(null);
  const [created, setCreated] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const operation = useRef(false);
  const attempts = useRef({});
  const destination = useRef('top');
  const previousView = useRef(view);
  const isAdmin = user?.role === 'admin';
  const authorizedView = ['users', 'admin'].includes(view) && !isAdmin ? 'profile' : view;

  function updateDisplaySettings() {
    setDisplayVersion(value => value + 1);
  }

  function changeLanguage(value) {
    try { localStorage.setItem('qonaq.language', value); } catch {}
    document.documentElement.lang = value;
    updateDisplaySettings();
  }

  function toggleFavorite(roomId) {
    const next = favoriteIds.includes(roomId) ? favoriteIds.filter(id => id !== roomId) : [...favoriteIds, roomId];
    setFavoriteIds(next);
    localStorage.setItem('qonaq.favorite-rooms', JSON.stringify(next));
  }

  async function run(work) {
    if (operation.current) return;
    operation.current = true;
    setPending(true);
    setError('');
    try {
      await work();
    } catch (err) {
      setError(err.message);
    } finally {
      operation.current = false;
      setPending(false);
    }
  }

  function scrollToSection(target, viewChanged = false) {
    window.requestAnimationFrame(() => {
      if (target === 'top') {
        window.scrollTo({top: 0, behavior: viewChanged ? 'instant' : 'auto'});
        const heading = document.querySelector('main h1');
        heading?.setAttribute('tabindex', '-1');
        heading?.focus({preventScroll: true});
      } else {
        const section = document.getElementById(target);
        section?.scrollIntoView({block: 'start'});
        const heading = section?.querySelector('h2');
        heading?.setAttribute('tabindex', '-1');
        heading?.focus({preventScroll: true});
      }
    });
  }

  function navigate(next, target = 'top') {
    setError('');
    if (next !== 'auth' && next !== 'home') setDraft(null);
    if (next !== 'bookings') setCreated(false);
    destination.current = target;
    if (view === next) scrollToSection(target);
    setView(next);
  }

  function goHome(event) {
    event?.preventDefault();
    if (operation.current) return;
    const target = event?.currentTarget.hash.slice(1) || 'top';
    setDraft(null);
    navigate('home', target);
  }

  useEffect(() => {
    if (previousView.current !== view) {
      previousView.current = view;
      scrollToSection(destination.current, true);
    }
  }, [view]);

  useEffect(() => {
    document.documentElement.lang = currentLanguage();
  }, []);

  // Курс USD/KZT нужен всему сайту: его читает money() из ui.jsx.
  useEffect(() => {
    const controller = new AbortController();
    api('/rates/usd-kzt', {signal: controller.signal}).then(result => {
      if (controller.signal.aborted) return;
      try { localStorage.setItem('qonaq.usd-kzt', String(result.rate)); } catch {}
      try { localStorage.setItem('qonaq.usd-kzt-date', String(result.date || '')); } catch {}
      updateDisplaySettings();
    }).catch(() => {
      // Без курса цены остаются в исходной валюте.
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    function expired() {
      setToken(null);
      setUser(null);
      attempts.current = {};
      setMode('login');
      destination.current = 'top';
      setView('auth');
      setError('Сессия закончилась. Войдите снова.');
    }
    window.addEventListener('session-expired', expired);
    return () => window.removeEventListener('session-expired', expired);
  }, []);

  useEffect(() => {
    if (!hasToken()) return;
    const controller = new AbortController();
    api('/users/me', {signal: controller.signal}).then(profile => {
      if (!controller.signal.aborted) setUser(profile);
    }).catch(() => {
      // An expired token is handled by session-expired. A network error allows another attempt on reload.
    }).finally(() => {
      if (!controller.signal.aborted) setRestoringSession(false);
    });
    return () => controller.abort();
  }, []);

  async function loadCatalog(offset = 0, signal) {
    const result = await api(`/rooms?limit=${pageSize}&offset=${offset}`, {signal});
    if (!signal?.aborted) setCatalog(result);
  }

  useEffect(() => {
    const controller = new AbortController();
    setCatalogLoading(true);
    setCatalogError('');
    setCatalog(emptyPage);
    loadCatalog(0, controller.signal).catch(err => {
      if (!controller.signal.aborted) setCatalogError(err.message);
    }).finally(() => {
      if (!controller.signal.aborted) setCatalogLoading(false);
    });
    return () => controller.abort();
  }, [isAdmin]);

  async function find(query, offset = 0) {
    const params = roomSearchParams(query);
    params.set('limit', String(pageSize));
    params.set('offset', String(offset));
    const page = await api('/rooms/available?' + params);
    setSearchResult({query, page});
    scrollToSection('rooms');
    return page;
  }

  function search() {
    run(async () => {
      if (!filters.check_in || filters.check_in < today() || filters.check_out <= filters.check_in) {
        throw new Error('Проверьте даты. Выезд должен быть позже заезда.');
      }
      if (filters.min_price && filters.max_price && Number(filters.min_price) > Number(filters.max_price)) {
        throw new Error('Минимальная цена должна быть меньше максимальной или равна ей.');
      }
      const query = stayQuery(filters, preferredRoom);
      const result = await find(query);
      if (preferredRoom && result.items.length) setDraft({room: result.items[0], dates: query});
    });
  }

  function selectRoom(room) {
    if (!searchResult) {
      setPreferredRoom(room);
      setError('');
      scrollToSection('search');
      return;
    }
    setError('');
    setDraft({room, dates: searchResult.query});
  }

  function updateFilters(update) {
    setFilters(update);
    setError('');
    setSearchResult(null);
  }

  function clearRoom() {
    setPreferredRoom(null);
    setSearchResult(null);
    setError('');
  }

  function searchAll() {
    setPreferredRoom(null);
    const {room_id, ...query} = searchResult.query;
    run(() => find(query));
  }

  function closeDraft() {
    if (operation.current) return;
    setDraft(null);
    setError('');
  }

  function openAuth() {
    setMode('login');
    navigate('auth');
  }

  function submitAccount(event) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    run(async () => {
      if (mode === 'register') await api('/auth/register', {method: 'POST', body});
      try {
        const result = await api('/auth/login', {method: 'POST', body: {email: body.email, password: body.password}});
        setToken(result.access_token);
        setUser(await api('/users/me'));
      } catch (err) {
        setToken(null);
        if (mode === 'register') {
          setMode('login');
          throw new Error('Аккаунт создан. Войдите с указанной почтой и паролем.');
        }
        throw err;
      }
      navigate('home', draft ? 'rooms' : 'top');
    });
  }

  function confirmBooking(extras = []) {
    if (!user) {
      setDraft(current => current ? {...current, extras} : current);
      openAuth();
      return;
    }
    run(async () => {
      const {room, dates} = draft;
      await api('/bookings', {method: 'POST', body: {
        room_id: room.id, check_in: dates.check_in, check_out: dates.check_out, guest_count: Number(dates.capacity), extras,
      }});
      setCreated(true);
      setSearchResult(null);
      setPreferredRoom(null);
      navigate('bookings');
    });
  }

  function logout() {
    setToken(null);
    setUser(null);
    attempts.current = {};
    goHome();
  }

  const page = searchResult?.page || catalog;

  return <>
    <a className="skip-link" href="#main">{translate('К основному содержанию')}</a>
    <header id="top" className="site-header">
      <div className="container header-inner">
        <Brand onClick={goHome}/>
        <nav aria-label={translate('Основная навигация')}>
          <a href="#rooms" onClick={goHome}>{translate('Номера')}</a>
          <a href="#hotel" onClick={goHome}>{translate('Об отеле')}</a>
          {!user && <a href="#experiences" onClick={goHome}>{translate('Впечатления')}</a>}
          {user && <>
            <button className="nav-button" disabled={pending} aria-current={view === 'bookings' ? 'page' : undefined} onClick={() => navigate('bookings')}>
              {translate(user.role === 'guest' ? 'Мои брони' : 'Все брони')}
            </button>
          </>}
        </nav>
        <div className="header-actions">
          {user ? <AccountMenu user={user} pending={pending} onProfile={() => navigate('profile')} onAdmin={() => navigate('admin')} onLogout={logout}/> :
            <button className="header-account" disabled={pending || restoringSession} onClick={openAuth}>
              <Icon name="guests" size={18}/>{translate(restoringSession ? 'Аккаунт' : 'Войти')}
            </button>}
          <LanguageSwitch value={currentLanguage()} onChange={changeLanguage}/>
          <a className="primary header-book" href="#search" onClick={goHome}>{translate('Забронировать')}</a>
        </div>
      </div>
    </header>
    {view === 'home' && <Home filters={filters} setFilters={updateFilters} onSearch={search} page={page}
      favoriteIds={favoriteIds} onToggleFavorite={toggleFavorite}
      searched={searchResult?.query} loading={catalogLoading && !searchResult} pending={pending} selectRoom={selectRoom}
      error={draft ? '' : error} catalogError={!searchResult && catalogError}
      preferredRoom={preferredRoom} clearRoom={clearRoom} searchAll={searchAll}
      retry={() => run(async () => {
        await loadCatalog();
        setCatalogError('');
      })}
      onPage={offset => run(() => searchResult ? find(searchResult.query, offset) : loadCatalog(offset))}/>}
    {view === 'auth' && <Account mode={mode} draft={draft} pending={pending} error={error} resetToken={resetToken}
      onForgotPassword={email => api('/auth/password/reset-request', {method: 'POST', body: {email}})}
      onResetPassword={body => api('/auth/password/reset', {method: 'POST', body})}
      returnHome={goHome} onSubmit={submitAccount} switchMode={next => {setMode(next); setError('');}}/>}
    {user && authorizedView === 'admin' && <Admin user={user} updateUser={setUser} goHome={goHome} attempts={attempts}
      onChanged={() => {setSearchResult(null); loadCatalog(0).catch(err => setCatalogError(err.message));}}/>}
    {user && !['home', 'auth', 'admin'].includes(authorizedView) && <Dashboard key={authorizedView} view={authorizedView} user={user}
      favoriteIds={favoriteIds} onToggleFavorite={toggleFavorite} onDisplaySettingsChange={updateDisplaySettings}
      updateUser={updated => setUser(current => current?.id === updated.id ? updated : current)}
      created={created} goHome={goHome} onBookings={() => navigate('bookings')} onLogout={logout} attempts={attempts}/>}
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="footer-brand"><Brand onClick={goHome}/><span><Icon name="pin" size={17}/> {translate('Алматы, Казахстан')}</span></div>
        <nav aria-label={translate('Навигация в подвале')}>
          <a href="#rooms" onClick={goHome}>{translate('Номера и люксы')}</a>
          <a href="#hotel" onClick={goHome}>{translate('Об отеле')}</a>
          <a href="#faq" onClick={goHome}>{translate('Частые вопросы')}</a>
        </nav>
        <small>{translate('Демонстрационный сайт Qonaq Hotel')}</small>
      </div>
    </footer>
    {view === 'home' && draft && <BookingDialog draft={draft} user={user} pending={pending} error={error}
      close={closeDraft} confirm={confirmBooking}/>}
  </>;
}

createRoot(document.getElementById('root')).render(<App/>);
