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
import type { AppLockConfig } from '../lib/appLock';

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
  /** 是否已开启本机人脸识别解锁（锁配置不随备份导出 / 导入） */
  appLockEnabled: boolean;
  /** 当前环境是否支持 WebAuthn 平台验证器（HTTPS + 受支持浏览器） */
  appLockSupported: boolean;
  /** 开启 / 关闭 / 刷新锁配置；传入 null 表示关闭 */
  applyAppLockConfig: (config: AppLockConfig | null) => void;
  /** 立即上锁（设置页「立即锁定」使用） */
  lockNow: () => void;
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
