import { useId } from 'react';
import { useLegalCopy } from '@/shared/legal/copy';
import { DRAFT_PREVIEW } from '@/shared/legal/types';

export type AgeCategory = 'ADULT' | 'AGE_14_17' | 'UNDER_14';
export const AGE_PREVIEW = DRAFT_PREVIEW && import.meta.env.VITE_S32_AGE_PREVIEW === 'true';

const categories: ReadonlyArray<[AgeCategory, '18+' | '14–17' | 'Under 14']> = [
  ['ADULT', '18+'], ['AGE_14_17', '14–17'], ['UNDER_14', 'Under 14'],
];

export function RegistrationAgeFields({ age, setAge }: {
  age: AgeCategory | undefined;
  setAge: (value: AgeCategory) => void;
}) {
  const name = useId();
  const copy = useLegalCopy();
  return <fieldset>
    <legend>{copy['Age category']}</legend>
    {categories.map(([category, label]) => <label key={category}>
      <input type="radio" name={name} value={category} checked={age === category} required
        onChange={() => setAge(category)} />
      {label === 'Under 14' ? copy[label] : label}{' '}
    </label>)}
    {age && age !== 'ADULT' && <p role="status">{copy['Independent registration unavailable']}</p>}
  </fieldset>;
}
