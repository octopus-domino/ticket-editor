import { guestRead } from './guest';

type Prompt = (revalidate: boolean) => Promise<boolean>;
let prompt: Prompt | undefined;

export function registerGuestAuthorPrompt(next: Prompt) {
  prompt = next;
  return () => { if (prompt === next) prompt = undefined; };
}

export function permitGuestAuthorAction(revalidate = false): Promise<boolean> {
  if (!prompt || (!revalidate && guestRead('legal-proof'))) return Promise.resolve(true);
  return prompt(revalidate);
}
