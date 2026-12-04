# ticket-editor

[![License: PEUL 1.0](docs/licensing/badges/license.svg)](LICENSE) [![Source: Available](docs/licensing/badges/source.svg)](PEUL-SCOPE.md#source-available) [![Personal Use: Free](docs/licensing/badges/personal.svg)](PEUL-SCOPE.md#personal-use) [![Education: Free](docs/licensing/badges/education.svg)](PEUL-SCOPE.md#education) [![Commercial Use: License Required](docs/licensing/badges/commercial.svg)](PEUL-SCOPE.md#commercial-use)

[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-blue?logo=typescript)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-18-blue?logo=react)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-5-purple?logo=vite)](https://vitejs.dev/)

Визуальный редактор для проектирования билетов, бланков и документов. Canvas на Konva, rich-text на TipTap, экспорт в SVG, PDF и PDF/A через серверный рендерер [`ticket-pdf`](https://github.com/octopus-domino/ticket-pdf).

## Licensing / Лицензирование

CoDoc — Source Available. Личное некоммерческое и разрешённое образовательное использование бесплатно. Код можно изучать, изменять и самостоятельно развёртывать в пределах лицензии. Для коммерческого использования предусмотрено отдельное соглашение. Пользователи сохраняют права на свои материалы. Прежние права на исторические версии сохраняются. Дополнительное разрешение включает коммерческое использование. Контакт правообладателя — <contact@codoc.site>.

CoDoc is Source Available. Personal non-commercial use and eligible educational use are free. You may study, modify and self-host covered code within the license. Commercial use requires a separate license. Users retain their rights in materials they create. Eligible historical versions retain their prior rights and have a separate permission that includes commercial use. Rightsholder contact: <contact@codoc.site>.

[LICENSE (EN)](LICENSE) · [Лицензия (RU)](LICENSE-RU.md) · [Охват / Scope](PEUL-SCOPE.md) · [Исторические версии / History](HISTORICAL-VERSIONS.md) · [Third-party notices](THIRD-PARTY-NOTICES.md)

PEUL применяется к отдельно обозначенным новым выпускам. Для исторических ревизий действует отдельное разрешение, включая коммерческое использование. Публикация документов сохраняет статус существующих программных ревизий.

PEUL applies to separately designated new releases. The separate historical permission includes commercial use. This documentation publication preserves the status of the existing software revisions.

[ticket-pdf](https://github.com/octopus-domino/ticket-pdf) · [ticket-infra](https://github.com/octopus-domino/ticket-infra) · [private-jorney](https://github.com/octopus-domino/private-jorney)


---

## Возможности

- **Canvas-редактор** (Konva) с drag & drop, трансформером, снапами, группами, слоями.
- **Rich Text** (TipTap) — форматирование, таблицы с per-side границами, вложенные списки.
- **Штампы и печати** — векторные фигуры, текст по дуге, заливка областей (anchor-fill).
- **Pathfinder** — union / subtract / intersect / xor через `polyclip-ts`.
- **Undo / Redo** (immer + лимиты по количеству и по байтам), автосохранение в localStorage.
- **Экспорт**:
  - JSON (импорт/экспорт документа целиком).
  - SVG (локально, `lib/svg/serialize.ts`).
  - SVG, PDF, PDF/A через `ticket-pdf` (встраивание картинок, встроенные шрифты).
- **Шаблоны** — типовые макеты и готовые бандлы (билет, заявление, каталог и т.д.).
- **Feature flags** — `src/shared/flags.ts`, включаются через `VITE_FEATURE_*`.

---

## Quick start

**Требования:** Node.js ≥ 20, npm ≥ 10.

```bash
# 1. Установить зависимости
npm install

# 2. (Опционально) настроить .env
cp .env.example .env
# По умолчанию: VITE_EXPORT_API=http://localhost:8080/api/export

# 3. Запустить dev-сервер
npm run dev
