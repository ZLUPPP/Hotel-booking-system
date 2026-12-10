import React, {useState, useEffect} from 'react';
import {detailsFor, specsFor} from './roomDetails';
import {capacityLabel, Icon, image, Modal, money} from './ui';
import {RoomRating} from './Reviews';
import {RoomEditor} from './Home';
import {api} from './api';
import {currentLanguage, translate} from './i18n';
import './room-card.css';

const amenityPresets = {
  standard: ['Wi-Fi', 'Кондиционер', 'Чайная станция', 'Душ', 'Сейф', 'Фен'],
  deluxe: ['Wi-Fi', 'Мягкий диван', 'Кофемашина', 'Панорамные окна', 'Мини-бар', 'Халаты и тапочки'],
  studio: ['Wi-Fi', 'Рабочая зона', 'Мини-кухня', 'Большие окна', 'Кофемашина', 'Умный ТВ'],
  family: ['Wi-Fi', 'Две зоны отдыха', 'Детская кроватка', 'Ванна', 'Холодильник', 'Чайный набор'],
  suite: ['Wi-Fi', 'Камин', 'Отдельная гостиная', 'Вид на горы', 'Премиум-косметика', 'Кофемашина'],
  residence: ['Wi-Fi', 'Обеденный стол', 'Полноценная кухня', 'Терраса с видом', 'Стиральная машина', 'Гардеробная']
};

const roomGalleries = {
  standard: [
    {src: 'room-standard', label: 'Интерьер спальни'},
    {src: 'lounge', label: 'Лаундж-зона отеля'},
    {src: 'breakfast', label: 'Завтрак в ресторане'},
    {src: 'mountains', label: 'Вид на предгорья Алатау'}
  ],
  deluxe: [
    {src: 'room-deluxe', label: 'Просторный делюкс'},
    {src: 'lounge', label: 'Лаундж-зона отеля'},
    {src: 'breakfast', label: 'Горячий завтрак'},
    {src: 'mountains', label: 'Панорама гор'}
  ],
  studio: [
    {src: 'room-studio', label: 'Светлая студия'},
    {src: 'lounge', label: 'Общее пространство'},
    {src: 'qonaq-alatau', label: 'Территория отеля'},
    {src: 'breakfast', label: 'Утренний кофе'}
  ],
  family: [
    {src: 'room-family', label: 'Семейный номер'},
    {src: 'breakfast', label: 'Завтрак для всей семьи'},
    {src: 'mountains', label: 'Горные маршруты рядом'},
    {src: 'lounge', label: 'Зона отдыха'}
  ],
  suite: [
    {src: 'room-suite', label: 'Камерный люкс'},
    {src: 'mountains', label: 'Вид из окон люкса'},
    {src: 'lounge', label: 'Вечерний лаундж'},
    {src: 'qonaq-alatau', label: 'Вид на отель'}
  ],
  residence: [
    {src: 'room-residence', label: 'Резиденция с гостиной'},
    {src: 'lounge', label: 'Обеденная зона'},
    {src: 'mountains', label: 'Горные вершины'},
    {src: 'breakfast', label: 'Завтрак в номер'}
  ]
};

// Функция генерации ближайших 14 дней с понятными надписями
function getNextFortnightDays() {
  const current = new Date();
  const days = [];
  for (let i = 0; i < 14; i++) {
    const d = new Date(current);
    d.setDate(current.getDate() + i);
    const iso = d.toISOString().slice(0, 10);
    const dayName = d.toLocaleDateString(currentLanguage(), {weekday: 'short'});
    const dayNumber = d.getDate();
    days.push({iso, dayName, dayNumber});
  }
  return days;
}

export function RoomCard({room, searched, selectRoom, saveRoom, pending}) {
  const [title, photo, description] = detailsFor(room);
  const specs = specsFor(room);
  const [showModal, setShowModal] = useState(false);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [isFavorite, setIsFavorite] = useState(false);

  // Календарь доступности на 2 недели
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [unavailableDates, setUnavailableDates] = useState(new Set());
  const [calendarFetched, setCalendarFetched] = useState(false);

  const fortnight = getNextFortnightDays();

  useEffect(() => {
    try {
      const favs = JSON.parse(localStorage.getItem('qonaq.favorite-rooms') || '[]');
      setIsFavorite(favs.includes(room.id));
    } catch {
      setIsFavorite(false);
    }

    const handler = event => {
      if (Array.isArray(event.detail)) {
        setIsFavorite(event.detail.includes(room.id));
      }
    };
    window.addEventListener('qonaq-favorites-changed', handler);
    return () => window.removeEventListener('qonaq-favorites-changed', handler);
  }, [room.id]);

  function toggleFavorite(e) {
    e.stopPropagation();
    try {
      const favs = JSON.parse(localStorage.getItem('qonaq.favorite-rooms') || '[]');
      const next = isFavorite ? favs.filter(id => id !== room.id) : [...favs, room.id];
      localStorage.setItem('qonaq.favorite-rooms', JSON.stringify(next));
      setIsFavorite(!isFavorite);
      window.dispatchEvent(new CustomEvent('qonaq-favorites-changed', {detail: next}));
    } catch {
      // ignore
    }
  }

  // Загрузка занятости на 14 дней
  async function fetchAvailability(e) {
    e.stopPropagation();
    if (calendarOpen) {
      setCalendarOpen(false);
      return;
    }
    setCalendarOpen(true);
    if (calendarFetched) return;

    setCalendarLoading(true);
    try {
      const checkPromises = fortnight.slice(0, 13).map(async (day, idx) => {
        const nextDay = fortnight[idx + 1].iso;
        try {
          const res = await api(`/rooms/available?check_in=${day.iso}&check_out=${nextDay}&room_id=${room.id}&capacity=1`);
          const available = res.items.some(r => r.id === room.id);
          return {date: day.iso, available};
        } catch {
          return {date: day.iso, available: true};
        }
      });

      const results = await Promise.all(checkPromises);
      const busySet = new Set(results.filter(r => !r.available).map(r => r.date));
      setUnavailableDates(busySet);
      setCalendarFetched(true);
    } catch {
      // ignore
    } finally {
      setCalendarLoading(false);
    }
  }

  const roomTypeKey = room.room_type?.toLowerCase();
  const gallery = roomGalleries[roomTypeKey] || [
    {src: photo, label: 'Интерьер номера'},
    {src: 'lounge', label: 'Лаундж отеля'},
    {src: 'mountains', label: 'Вид на горы'}
  ];
  const amenities = amenityPresets[roomTypeKey] || ['Wi-Fi', 'Кондиционер', 'Всё необходимое'];

  function handleCardClick(e) {
    if (e.target.closest('button') || e.target.closest('.room-editor') || e.target.closest('a') || e.target.closest('.room-card-calendar-popover')) {
      return;
    }
    setActivePhotoIdx(0);
    setShowModal(true);
  }

  function handlePrevPhoto(e) {
    e.stopPropagation();
    setActivePhotoIdx(idx => (idx === 0 ? gallery.length - 1 : idx - 1));
  }

  function handleNextPhoto(e) {
    e.stopPropagation();
    setActivePhotoIdx(idx => (idx === gallery.length - 1 ? 0 : idx + 1));
  }

  return (
    <>
      <article
        className="room room-card"
        onClick={handleCardClick}
        role="button"
        tabIndex={0}
        onKeyDown={e => {
          if (e.key === 'Enter' || e.key === ' ') {
            if (!e.target.closest('button') && !e.target.closest('.room-editor')) {
              e.preventDefault();
              setActivePhotoIdx(0);
              setShowModal(true);
            }
          }
        }}
        aria-label={`${translate('Номер')} ${room.number}: ${translate(title)}. ${translate('Открыть подробности')}`}
      >
        <div className="room-photo room-card-photo">
          <img
            src={image(photo)}
            alt={`${translate('Пример интерьера категории')} «${translate(title)}»`}
            loading="lazy"
            width="900"
            height="600"
          />
          {!room.is_active ? (
            <span className="room-card-badge is-inactive">{translate('Номер отключён')}</span>
          ) : (
            <span className="room-card-badge">№ {room.number}</span>
          )}

          <div className="room-card-top-controls">
            {/* Кнопка доступности в календаре */}
            <button
              type="button"
              className={`room-card-ctrl-btn ${calendarOpen ? 'is-active' : ''}`}
              onClick={fetchAvailability}
              aria-label={translate('Календарь свободных дат на 2 недели')}
              title={translate('Доступность на ближайшие 2 недели')}
            >
              <Icon name="calendar" size={18} />
            </button>

            {/* Избранное */}
            <button
              type="button"
              className={`room-card-ctrl-btn ${isFavorite ? 'is-fav' : ''}`}
              onClick={toggleFavorite}
              aria-label={translate(isFavorite ? 'Удалить из избранного' : 'Добавить в избранное')}
              title={translate(isFavorite ? 'В избранном' : 'Добавить в избранное')}
            >
              <Icon name="heart" size={18} />
            </button>
          </div>

          {/* Всплывающий увеличенный мини-календарь доступности */}
          {calendarOpen && (
            <div className="room-card-calendar-popover" onClick={e => e.stopPropagation()}>
              <div className="calendar-popover-head">
                <span>{translate('Календарь на 14 дней')}</span>
                <button
                  type="button"
                  className="calendar-popover-close"
                  onClick={() => setCalendarOpen(false)}
                  aria-label={translate('Закрыть календарь')}
                >
                  <Icon name="close" size={16} />
                </button>
              </div>

              {calendarLoading ? (
                <div className="calendar-popover-loading">{translate('Проверяем доступность дат…')}</div>
              ) : (
                <div className="calendar-popover-days">
                  {fortnight.slice(0, 14).map(d => {
                    const isBusy = unavailableDates.has(d.iso);
                    return (
                      <div
                        key={d.iso}
                        className={`calendar-popover-day ${isBusy ? 'is-busy' : 'is-free'}`}
                        title={`${d.iso}: ${translate(isBusy ? 'Занято' : 'Свободно')}`}
                      >
                        <span className="popover-day-name">{d.dayName}</span>
                        <span className="popover-day-num">{d.dayNumber}</span>
                        <span className="popover-day-dot"></span>
                      </div>
                    );
                  })}
                </div>
              )}
              <div className="calendar-popover-legend">
                <span><i className="dot free" /> {translate('Свободно')}</span>
                <span><i className="dot busy" /> {translate('Занято')}</span>
              </div>
            </div>
          )}
        </div>

        {/* Только самая важная информация на карточке */}
        <div className="room-content room-card-content">
          <div className="room-info room-card-info">
            <span className="room-card-number">{translate('Номер')} {room.number}</span>
            <span className="room-card-capacity">
              <Icon name="guests" size={16} /> {capacityLabel(room.capacity)}
            </span>
          </div>

          <h3 className="room-card-title">{translate(title)}</h3>
          <RoomRating room={room} />

          <div className="room-rate room-card-rate">
            <p className="price room-card-price">
              {money(room.price_per_night, room.currency)} <small>/ {translate('ночь')}</small>
            </p>
            {searched && (
              <p className="room-total room-card-total">
                {money(room.total_amount, room.currency)} {translate('за весь период')}
              </p>
            )}
          </div>

          <div className="room-card-actions">
            <button
              type="button"
              className="room-action room-card-action"
              disabled={pending || !room.is_active}
              onClick={e => {
                e.stopPropagation();
                selectRoom(room);
              }}
              aria-label={`${translate(searched ? 'Забронировать' : 'Выбрать даты')}: ${translate('номер')} ${room.number}`}
            >
              {translate(searched ? 'Забронировать' : 'Выбрать даты')}
              <Icon name="arrow" size={18} />
            </button>
          </div>

          {saveRoom && (
            <div onClick={e => e.stopPropagation()}>
              <RoomEditor room={room} busy={pending} save={body => saveRoom(room.id, body)} />
            </div>
          )}
        </div>
      </article>

      {/* Модальное окно: вся подробная информация открывается только при входе в номер */}
      {showModal && (
        <Modal
          title={`${translate(title)} · ${translate('Номер')} ${room.number}`}
          className="room-details-dialog"
          onClose={() => setShowModal(false)}
        >
          <div className="room-modal-container">
            {/* Фотогалерея номера */}
            <div className="room-gallery">
              <div className="room-gallery-main">
                <img
                  src={image(gallery[activePhotoIdx].src)}
                  alt={translate(gallery[activePhotoIdx].label)}
                />
                {gallery.length > 1 && (
                  <>
                    <button
                      type="button"
                      className="room-gallery-nav-btn room-gallery-nav-prev"
                      onClick={handlePrevPhoto}
                      aria-label={translate("Предыдущее фото")}
                    >
                      <Icon name="left" size={18} />
                    </button>
                    <button
                      type="button"
                      className="room-gallery-nav-btn room-gallery-nav-next"
                      onClick={handleNextPhoto}
                      aria-label={translate("Следующее фото")}
                    >
                      <Icon name="right" size={18} />
                    </button>
                  </>
                )}
                <span className="room-gallery-caption">
                  {translate(gallery[activePhotoIdx].label)} ({activePhotoIdx + 1} {translate("из")} {gallery.length})
                </span>
              </div>

              {gallery.length > 1 && (
                <div className="room-gallery-thumbs">
                  {gallery.map((item, index) => (
                    <button
                      key={item.src + index}
                      type="button"
                      className={`room-gallery-thumb ${index === activePhotoIdx ? 'is-active' : ''}`}
                      onClick={() => setActivePhotoIdx(index)}
                      aria-label={translate(item.label)}
                    >
                      <img src={image(item.src)} alt={translate(item.label)} />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {description && <p className="room-modal-desc">{translate(description)}</p>}

            {/* Идеально ровные карточки характеристик */}
            <div className="room-modal-specs">
              <div className="room-modal-spec">
                <span className="room-modal-spec-label">{translate('Площадь')}</span>
                <span className="room-modal-spec-val">{translate(specs.area)}</span>
              </div>
              <div className="room-modal-spec">
                <span className="room-modal-spec-label">{translate('Спальные места')}</span>
                <span className="room-modal-spec-val">{translate(specs.beds)}</span>
              </div>
              <div className="room-modal-spec">
                <span className="room-modal-spec-label">{translate('Расположение')}</span>
                <span className="room-modal-spec-val">{translate(specs.floor)}</span>
              </div>
              <div className="room-modal-spec">
                <span className="room-modal-spec-label">{translate('Вместимость')}</span>
                <span className="room-modal-spec-val">
                  {capacityLabel(room.capacity)}
                </span>
              </div>
            </div>

            <div className="room-modal-amenities">
              <h4>{translate('Удобства и оснащение категории')}</h4>
              <div className="room-modal-amenities-list">
                {amenities.map(item => (
                  <div key={item} className="room-modal-amenity-item">
                    <Icon name="check" size={16} />
                    <span>{translate(item)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="room-modal-footer">
              <div>
                <p className="price">
                  {money(room.price_per_night, room.currency)} <small>/ {translate('ночь')}</small>
                </p>
                {searched && (
                  <p className="room-total">
                    {money(room.total_amount, room.currency)} {translate('за весь период')}
                  </p>
                )}
              </div>

              <button
                className="primary"
                disabled={pending || !room.is_active}
                onClick={() => {
                  setShowModal(false);
                  selectRoom(room);
                }}
              >
                {translate(searched ? 'Забронировать' : 'Выбрать даты')} <Icon name="arrow" size={17} />
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
