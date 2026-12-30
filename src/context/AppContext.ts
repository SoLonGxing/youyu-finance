import { createContext, useContext } from 'react';
import type {
  AppData,
  AppSettings,
  AssetInput,
  ConfirmState,
  IncomeInput,
  LiabilityInput,
  ModalState,
  Page,
  PlanInput,
  ReminderItem,
  ToastAction,
  ToastItem,
  ToastTone,
} from '../types';
import type { NotifyPermission } from '../lib/reminders';

export interface AppContextValue {
  data: AppData;
  today: string;
  page: Page;
  navigate: (page: Page) => void;
  /** 当前打开的资产详情 id（仅 asset-detail 页面有值） */
  activeAssetId: string | null;
  /** 打开隐藏的资产详情页（不在主菜单中） */
  openAsset: (assetId: string) => void;

  reminderItems: ReminderItem[];
  permission: NotifyPermission;
  refreshPermission: () => void;
  openNotifications: () => void;

  modal: ModalState;
  openModal: (modal: NonNullable<ModalState>) => void;
  closeModal: () => void;

  confirm: ConfirmState | null;
  requestConfirm: (confirm: ConfirmState) => void;
  closeConfirm: () => void;

  saveAsset: (input: AssetInput, id?: string) => void;
  deleteAsset: (id: string) => void;

  saveLiability: (input: LiabilityInput, id?: string) => void;
  deleteLiability: (id: string) => void;

  savePlan: (input: PlanInput, id?: string) => void;
  deletePlan: (id: string) => void;
  markPlanExecuted: (planId: string) => void;

  saveIncome: (input: IncomeInput, id?: string) => void;
  deleteRecord: (id: string) => void;

  updateSettings: (patch: Partial<AppSettings>) => void;
  togglePrivacy: () => void;
  setBrowserNotify: (enabled: boolean) => Promise<void>;
  testBrowserNotify: () => Promise<void>;

  exportBackup: () => void;
  applyImportedData: (data: AppData) => void;
  exportCalendar: () => void;
  resetToSample: () => void;
  clearAllData: () => void;

  toasts: ToastItem[];
  showToast: (message: string, tone?: ToastTone, action?: ToastAction) => void;
  dismissToast: (id: string) => void;
}

export const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp 必须在 AppProvider 内使用');
  return value;
}
