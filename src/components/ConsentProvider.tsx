import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  buildConsentRecord,
  CONSENT_CHANGE_EVENT,
  CONSENT_STORAGE_KEY,
  ConsentRecord,
  hasEssentialConsent,
  hasOptionalConsent,
  isCoreDeclined as checkCoreDeclined,
  needsConsentPrompt,
  readConsent,
  saveConsent,
} from '../lib/consent';

interface ConsentContextValue {
  consent: ConsentRecord;
  needsPrompt: boolean;
  isEssentialAllowed: boolean;
  isOptionalAllowed: boolean;
  isCoreDeclined: boolean;
  isPreferenceOpen: boolean;
  openPreferences: (reasonMessage?: string | null) => void;
  closePreferences: () => void;
  promptReason: string | null;
  acceptAll: () => void;
  acceptEssentialOnly: () => void;
  saveCustom: (optional: boolean) => void;
  declineCore: () => Promise<void>;
}

const ConsentContext = createContext<ConsentContextValue | null>(null);

export const ConsentProvider: React.FC<{
  children: React.ReactNode;
  onCoreDeclined?: () => Promise<void> | void;
}> = ({ children, onCoreDeclined }) => {
  const [consent, setConsent] = useState<ConsentRecord>(() => readConsent());
  const [isPreferenceOpen, setIsPreferenceOpen] = useState(false);
  const [promptReason, setPromptReason] = useState<string | null>(null);

  useEffect(() => {
    const syncFromStore = () => setConsent(readConsent());
    const onStorage = (e: StorageEvent) => {
      if (e.key === CONSENT_STORAGE_KEY || e.key === null) {
        syncFromStore();
      }
    };
    window.addEventListener(CONSENT_CHANGE_EVENT, syncFromStore);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(CONSENT_CHANGE_EVENT, syncFromStore);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const openPreferences = useCallback((reasonMessage?: string | null) => {
    setPromptReason(reasonMessage ?? null);
    setIsPreferenceOpen(true);
  }, []);

  const closePreferences = useCallback(() => {
    setIsPreferenceOpen(false);
    setPromptReason(null);
  }, []);

  const acceptAll = useCallback(() => {
    const next = saveConsent(buildConsentRecord('all', true));
    setConsent(next);
    setIsPreferenceOpen(false);
    setPromptReason(null);
  }, []);

  const acceptEssentialOnly = useCallback(() => {
    const next = saveConsent(buildConsentRecord('essential_only', false));
    setConsent(next);
    setIsPreferenceOpen(false);
    setPromptReason(null);
  }, []);

  const saveCustom = useCallback((optional: boolean) => {
    const next = saveConsent(buildConsentRecord('custom', optional));
    setConsent(next);
    setIsPreferenceOpen(false);
    setPromptReason(null);
  }, []);

  const declineCore = useCallback(async () => {
    const next = saveConsent(buildConsentRecord('declined_core', false));
    setConsent(next);
    setIsPreferenceOpen(false);
    setPromptReason(null);
    if (onCoreDeclined) {
      await onCoreDeclined();
    }
  }, [onCoreDeclined]);

  const value = useMemo<ConsentContextValue>(
    () => ({
      consent,
      needsPrompt: needsConsentPrompt(consent),
      isEssentialAllowed: hasEssentialConsent(consent),
      isOptionalAllowed: hasOptionalConsent(consent),
      isCoreDeclined: checkCoreDeclined(consent),
      isPreferenceOpen,
      openPreferences,
      closePreferences,
      promptReason,
      acceptAll,
      acceptEssentialOnly,
      saveCustom,
      declineCore,
    }),
    [
      consent,
      isPreferenceOpen,
      openPreferences,
      closePreferences,
      promptReason,
      acceptAll,
      acceptEssentialOnly,
      saveCustom,
      declineCore,
    ],
  );

  return <ConsentContext.Provider value={value}>{children}</ConsentContext.Provider>;
};

export function useConsent(): ConsentContextValue {
  const ctx = useContext(ConsentContext);
  if (!ctx) {
    throw new Error('useConsent phải được sử dụng bên trong ConsentProvider');
  }
  return ctx;
}
