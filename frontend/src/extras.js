export const extraServices = [
  {
    id: 'breakfast',
    title: 'Завтрак (шведский стол / в номер)',
    description: 'Горячие блюда, свежая выпечка, фрукты и кофе',
    priceKzt: 6500,
    priceUsd: 15,
  },
  {
    id: 'transfer',
    title: 'Трансфер из/в аэропорт',
    description: 'Встреча в терминале и комфортная поездка до отеля',
    priceKzt: 12000,
    priceUsd: 25,
  },
  {
    id: 'spa',
    title: 'SPA-зона / сауна / массаж',
    description: 'Доступ в термальную зону, сауну и расслабляющий уход',
    priceKzt: 18000,
    priceUsd: 38,
  },
];

export function extraPrice(service, currency = 'KZT') {
  return currency === 'USD' ? service.priceUsd : service.priceKzt;
}

export function extrasTotal(selectedIds = [], currency = 'KZT') {
  const chosen = new Set(selectedIds);
  return extraServices.reduce(
    (sum, service) => (chosen.has(service.id) ? sum + extraPrice(service, currency) : sum),
    0,
  );
}

export function extraTitle(id) {
  return extraServices.find(service => service.id === id)?.title || id;
}
