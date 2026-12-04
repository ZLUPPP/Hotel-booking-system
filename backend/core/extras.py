from __future__ import annotations

from decimal import Decimal

EXTRA_SERVICES = {
    'breakfast': {
        'title': 'Завтрак (шведский стол / в номер)',
        'price_kzt': Decimal('6500.00'),
        'price_usd': Decimal('15.00'),
    },
    'transfer': {
        'title': 'Трансфер из/в аэропорт',
        'price_kzt': Decimal('12000.00'),
        'price_usd': Decimal('25.00'),
    },
    'spa': {
        'title': 'SPA-зона / сауна / массаж',
        'price_kzt': Decimal('18000.00'),
        'price_usd': Decimal('38.00'),
    },
}


def normalize_extras(extras: list[str] | None) -> list[str]:
    seen = set()
    result = []
    for code in extras or []:
        if code not in seen:
            seen.add(code)
            result.append(code)
    return result


def extras_total(extras: list[str] | None, currency: str) -> Decimal:
    total = Decimal('0.00')
    key = 'price_usd' if currency == 'USD' else 'price_kzt'
    for code in normalize_extras(extras):
        service = EXTRA_SERVICES.get(code)
        if service:
            total += service[key]
    return total
