export const roomDetails = {
  standard: ['Классический', 'room-standard', 'Уютный номер с тёплой отделкой из дерева для короткого отдыха вдвоём.'],
  deluxe: ['Делюкс', 'room-deluxe', 'Двухместный номер с мягким диваном и отдельным уголком для отдыха.'],
  studio: ['Студия', 'room-studio', 'Светлая студия с большими окнами и местом для работы или чтения.'],
  family: ['Семейный', 'room-family', 'Просторный номер для семьи или компании до четырёх гостей.'],
  suite: ['Люкс', 'room-suite', 'Камерный люкс с приглушённым светом и отделкой из тёмного дерева.'],
  residence: ['Резиденция', 'room-residence', 'Номер для длительной поездки с зоной отдыха и обеденным столом.'],
};

export const roomSpecs = {
  standard: {area: '26 м²', beds: 'Queen Size (160×200)', floor: '2–3 этаж'},
  deluxe: {area: '36 м²', beds: 'King Size (180×200)', floor: '3–4 этаж'},
  studio: {area: '42 м²', beds: 'King Size или Twin', floor: '4 этаж'},
  family: {area: '54 м²', beds: 'King Size + 2 Twin', floor: '2 этаж'},
  suite: {area: '65 м²', beds: 'Grand King Size (200×200)', floor: '5 этаж'},
  residence: {area: '88 м²', beds: 'Master King + Twin', floor: '5 этаж, пентхаус'},
};

export function specsFor(room) {
  const key = (room?.room_type || '').toLowerCase();
  return roomSpecs[key] || {area: '30 м²', beds: 'King Size', floor: '2 этаж'};
}

export function detailsFor(room) {
  const key = room.room_type.toLowerCase();
  return Object.hasOwn(roomDetails, key) ? roomDetails[key] : [room.room_type, 'room-standard', ''];
}
