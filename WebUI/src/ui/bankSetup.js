import '@abdsynths/shared/components/BankManager/unifiedBank.css';
import { createWorkspacePropertiesSaver, openWorkspaceBackupModal, UnifiedBankModal } from '@abdsynths/shared/components/BankManager/index.js';
import { createWorkspaceStorageDriver } from '@abdsynths/shared/utils/BanksStorage/index.js';
import {
  applyWorkspaceBackup,
  base64ToBytes,
  createWorkspaceBackup,
  encodeCoverToWebpDataUrl,
  inspectBackupRestorePlan,
  scanWorkspace,
  storeCoverDataUrl,
} from '@abdsynths/bank-manager-workspace';

const EMULATOR1_SCOPE_MODELS = ['emu-emulator1'];
const EMULATOR1_CATALOG = [{ modelId: 'emu-emulator1', modelName: 'E-mu Emulator I', brand: 'E-mu Systems' }];

export function openEmulator1UnifiedBankModal({ bridge, locale = 'es', onClose } = {}) {
  const storageDriver = createWorkspaceStorageDriver({});
  const folderLabel = locale === 'es' ? 'Carpeta...' : 'Folder...';
  const e1Registry = {
    decodeFile(_bytes, hints) {
      return {
        modelId: hints?.folderModelId || 'emu-emulator1',
        confidence: hints?.folderModelId ? 'high' : 'medium',
        bankName: String(hints?.relPath || '').split('/').pop() || '',
        formatId: 'emu_emulator1',
      };
    },
  };

  let modal = null;
  const refreshWorkspace = async () => {
    const cfg = await storageDriver.getConfig?.().catch(() => null);
    if (cfg?.banksRootDir) modal?.view?.setStatus?.(`Workspace: ${cfg.banksRootDir}`);
    const result = await scanWorkspace({
      driver: storageDriver,
      registry: e1Registry,
      scopeModels: EMULATOR1_SCOPE_MODELS,
      modelCatalog: EMULATOR1_CATALOG,
    }).catch(() => ({ banks: [] }));
    modal?.setWorkspaceData({ banks: Array.isArray(result?.banks) ? result.banks : [] });
  };

  modal = new UnifiedBankModal({
    modelId: 'emu-emulator1',
    locale,
    badge: 'EMULATOR I',
    title: 'ABDEMLTR-I — BANK MANAGER',
    size: 'xl',
    mode: 'modal',
    closedby: 'any',
    closeLabel: locale === 'es' ? 'Cerrar' : 'Close',
    scopeModels: EMULATOR1_SCOPE_MODELS,
    modelCatalog: EMULATOR1_CATALOG,
    banks: [],
    renderToolbarExtra: () => `<button type="button" class="abd-ubm-btn" data-act="pick-folder">${folderLabel}</button>`,
    onPickFolder: async () => {
      await storageDriver.pickBanksRootDir?.();
      await refreshWorkspace();
    },
    onRefresh: async () => {
      await refreshWorkspace();
    },
    ...createWorkspacePropertiesSaver({
      storageDriver,
      defaultModelId: 'emu-emulator1',
      encodeCover: encodeCoverToWebpDataUrl,
      storeCoverDataUrl,
      onSaved: refreshWorkspace,
    }),
    onLoadSlot: async (slot, slotIdx) => {
      const idx = Number.isFinite(Number(slot?.factoryIndex ?? slotIdx)) ? Number(slot?.factoryIndex ?? slotIdx) : 0;
      bridge?.loadFactoryPreset?.(idx);
      return true;
    },
    onLoadBank: async (bank) => {
      if (!bank?.relPath) return false;
      const res = await storageDriver.readFile?.(bank.relPath, 'base64').catch(() => null);
      if (!res?.ok || !res.content) return false;
      const bytes = base64ToBytes(res.content);
      await bridge?.importBankArchive?.(bank.name || bank.relPath, bytes.buffer);
      return true;
    },
    onOpenBackup: () => openWorkspaceBackupModal({
      banks: [],
      scopeModels: EMULATOR1_SCOPE_MODELS,
      models: EMULATOR1_CATALOG,
      locale,
      onCreateBackup: ({ selectedModels }) => createWorkspaceBackup({ driver: storageDriver, scopeModels: EMULATOR1_SCOPE_MODELS, selectedModels }),
      onInspectBackupPlan: (backupBytes) => inspectBackupRestorePlan({ driver: storageDriver, backupBytes, scopeModels: EMULATOR1_SCOPE_MODELS }),
      onApplyBackup: ({ backupBytes, selectedRelPaths, conflictStrategy }) => applyWorkspaceBackup({ driver: storageDriver, backupBytes, selectedRelPaths, conflictStrategy, scopeModels: EMULATOR1_SCOPE_MODELS }),
      onRestored: async () => { await refreshWorkspace(); },
    }),
    onClose: () => { onClose?.(); },
  });

  modal.open();
  void refreshWorkspace();
  return { modal, close: () => modal.close() };
}
