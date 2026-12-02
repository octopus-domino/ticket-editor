import type { LegalType } from './types';

const marker = 'CODOC_SYNTHETIC_EDITOR_PREVIEW';

export const draftFaq = [{ question: 'Проверка раскрываемого блока', answer: marker }];
export const draftCards = [['Тестовый раздел', 'Фикстура', marker]];

export const DRAFTS: Partial<Record<LegalType, string>> = {
  TERMS_OF_USE: `# Тестовая страница соглашения\n\n${marker}\n`,
  PRIVACY_POLICY: `# Тестовая страница конфиденциальности\n\n${marker}\n`,
  COMMERCIAL_TERMS: `# Тестовая коммерческая страница\n\n${marker}\n`,
  THIRD_PARTY_NOTICES: `# Тестовая страница уведомлений\n\n${marker}\n`,
  LICENSING_POLICY: `# Тестовая страница лицензирования\n\n${marker}\n`,
};
