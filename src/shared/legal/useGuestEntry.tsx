import { useEffect, useRef, useState } from 'react';
import { guestRead } from '@/shared/session/guest';
import { GuestTermsNotice } from './GuestTermsNotice';
import { useLegalCopy } from './copy';
import { getLegalMode } from './api';

export function useGuestEntry() {
  const copy = useLegalCopy();
  const dialog = useRef<HTMLDialogElement>(null);
  const [continueToEditor, setContinueToEditor] = useState<() => void>();

  useEffect(() => {
    if (continueToEditor) dialog.current?.showModal();
  }, [continueToEditor]);

  async function enterGuest(enter: () => void) {
    if (!guestRead('legal-proof') && await getLegalMode() === 'ACCEPTANCE_REQUIRED') {
      setContinueToEditor(() => enter);
    } else {
      enter();
    }
  }

  return {
    enterGuest,
    prompt: continueToEditor && <dialog ref={dialog} className="legal-dialog" aria-label={copy['Account heading']}
      onClose={() => setContinueToEditor(undefined)}>
      <GuestTermsNotice required onReady={() => {
        dialog.current?.close();
        continueToEditor();
      }} />
      <form method="dialog"><button type="submit">{copy.Back}</button></form>
    </dialog>,
  };
}
