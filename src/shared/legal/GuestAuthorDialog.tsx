import { useEffect, useRef, useState } from 'react';
import { getLegalMode, verifyGuestProof } from './api';
import { guestRead, guestRemove } from '@/shared/session/guest';
import { GuestTermsNotice } from './GuestTermsNotice';
import { useLegalCopy } from './copy';
import { registerGuestAuthorPrompt } from '@/shared/session/guestAuthorGuard';

export function GuestAuthorDialog() {
  const copy = useLegalCopy();
  const dialog = useRef<HTMLDialogElement>(null);
  const pending = useRef<{ promise: Promise<boolean>; complete: (accepted: boolean) => void }>();
  const [open, setOpen] = useState(false);

  function finish(accepted: boolean) {
    pending.current?.complete(accepted);
    pending.current = undefined;
    setOpen(false);
  }

  useEffect(() => {
    let active = true;
    const unregister = registerGuestAuthorPrompt(async revalidate => {
      if (await getLegalMode() !== 'ACCEPTANCE_REQUIRED') return true;
      const proof = guestRead('legal-proof');
      if (revalidate && proof) {
        if (await verifyGuestProof(proof)) return active;
        if (guestRead('legal-proof') === proof) guestRemove('legal-proof');
      }
      if (!active) return false;
      if (!pending.current) {
        let complete!: (accepted: boolean) => void;
        const promise = new Promise<boolean>(resolve => { complete = resolve; });
        pending.current = { promise, complete };
        setOpen(true);
      }
      return pending.current.promise;
    });
    return () => {
      active = false;
      pending.current?.complete(false);
      pending.current = undefined;
      unregister();
    };
  }, []);

  useEffect(() => {
    if (open) dialog.current?.showModal();
  }, [open]);

  if (!open) return null;
  return <dialog ref={dialog} className="legal-dialog" aria-label={copy['Account heading']} onClose={() => finish(false)}>
    <GuestTermsNotice required onReady={() => finish(true)} />
    <form method="dialog"><button type="submit">{copy.Back}</button></form>
  </dialog>;
}
