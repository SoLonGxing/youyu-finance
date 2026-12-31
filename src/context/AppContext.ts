import { createContext, useContext } from 'react';
import type {
  AppData,
  AppSettings,
  AssetInput,
  ConfirmState,
  IncomeInput,
  InstitutionDictionary,
  LiabilityInput,
  ModalState,
  Page,
  PlanInput,
  ReminderItem,
  StockDividendInput,
  StockTradeInput,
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
  /** 当前打开的负债详情 id（仅 liability-detail 页面有值） */
  activeLiabilityId: string | null;
  /** 打开隐藏的负债详情页（不在主菜单中） */
  openLiability: (liabilityId: string) => void;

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

  /** 股票买卖交易记录（投资理财资产） */
  saveTrade: (assetId: string, input: StockTradeInput, id?: string) => void;
  deleteTrade: (assetId: string, id: string) => void;
  /** 股票分红记录（投资理财资产） */
  saveDividend: (assetId: string, input: StockDividendInput, id?: string) => void;
  deleteDividend: (assetId: string, id: string) => void;

  saveLiability: (input: LiabilityInput, id?: string) => void;
  /** 删除负债；planAction 控制关联还款计划：一并删除或保留为普通支出计划（默认保留） */
  deleteLiability: (id: string, planAction?: 'delete' | 'keep') => void;

  savePlan: (input: PlanInput, id?: string) => void;
  deletePlan: (id: string) => void;
  markPlanExecuted: (planId: string) => void;

  saveIncome: (input: IncomeInput, id?: string) => void;
  deleteRecord: (id: string) => void;

  updateSettings: (patch: Partial<AppSettings>) => void;
  togglePrivacy: () => void;
  /** 更新按资产类别维护的机构字典（设置页机构字典编辑使用） */
  updateInstitutionDict: (next: InstitutionDictionary) => void;
  /** 是否已开启本机应用锁（密码必填；锁配置不随备份导出 / 导入） */
  appLockEnabled: boolean;
  /** 应用锁是否已附加 Face ID 快捷解锁凭证（仅 iPhone / iPad） */
  appLockFaceIdEnabled: boolean;
  /** 当前环境是否支持 WebAuthn 平台验证器（仅 iPhone / iPad + HTTPS + 受支持浏览器） */
  appLockSupported: boolean;
  /** 开启 / 关闭 / 刷新锁配置；传入 null 表示关闭（启用时自动上锁） */
  applyAppLockConfig: (config: AppLockConfig | null) => void;
  /** 仅更新锁配置（如开启 / 关闭 Face ID），不改变当前锁定状态 */
  updateAppLockConfig: (config: AppLockConfig) => void;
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
