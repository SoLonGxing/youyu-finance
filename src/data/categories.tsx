import type { LucideIcon } from 'lucide-react';
import {
  Banknote,
  Building2,
  Car,
  CircleEllipsis,
  CreditCard,
  Gem,
  HandCoins,
  Home,
  Hourglass,
  Landmark,
  PiggyBank,
  ReceiptText,
  Repeat,
  ShoppingBag,
  Smartphone,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import type {
  AssetCategory,
  AssetNature,
  AssetTypeDef,
  BuiltinAssetCategory,
  Cycle,
  InstitutionDictionary,
  LiabilityCategory,
  PlanKind,
} from '../types';

export interface CategoryMeta {
  label: string;
  shortLabel: string;
  color: string;
  soft: string;
  icon: LucideIcon;
}

export const ASSET_CATEGORY_ORDER: BuiltinAssetCategory[] = [
  'cash',
  'bank',
  'ewallet',
  'demandDeposit',
  'timeDeposit',
  'investment',
  'property',
  'receivable',
  'other',
];

export const ASSET_CATEGORIES: Record<BuiltinAssetCategory, CategoryMeta> = {
  cash: { label: '现金', shortLabel: '现金', color: '#B88327', soft: '#FAF1DF', icon: Banknote },
  bank: { label: '银行卡', shortLabel: '银行卡', color: '#1F6B54', soft: '#E6F0EB', icon: Landmark },
  ewallet: { label: '电子钱包', shortLabel: '电子钱包', color: '#3F6FA8', soft: '#EAF1F9', icon: Smartphone },
  demandDeposit: { label: '活期存款', shortLabel: '活期', color: '#3F7C78', soft: '#E8F3F1', icon: PiggyBank },
  timeDeposit: { label: '定期存款', shortLabel: '定期', color: '#5B6C8F', soft: '#EEF1F7', icon: Hourglass },
  investment: { label: '投资理财', shortLabel: '投资理财', color: '#7658A8', soft: '#F0EBF8', icon: TrendingUp },
  property: { label: '房产车辆', shortLabel: '房产车辆', color: '#B5684A', soft: '#F8ECE6', icon: Home },
  receivable: { label: '应收款', shortLabel: '应收款', color: '#4D855F', soft: '#EAF3EC', icon: HandCoins },
  other: { label: '其他资产', shortLabel: '其他资产', color: '#6F7A74', soft: '#EEF0ED', icon: Gem },
};

export function isBuiltinAssetCategory(value: unknown): value is BuiltinAssetCategory {
  return typeof value === 'string' && (ASSET_CATEGORY_ORDER as readonly string[]).includes(value);
}

/** 默认资产类型：9 个内置类型（可重命名，但不可删除） */
export function createDefaultAssetTypes(): AssetTypeDef[] {
  return ASSET_CATEGORY_ORDER.map((id) => ({
    id,
    label: ASSET_CATEGORIES[id].label,
    template: id,
    builtin: true,
  }));
}

const FALLBACK_ASSET_TYPE: AssetTypeDef = {
  id: 'other',
  label: ASSET_CATEGORIES.other.label,
  template: 'other',
  builtin: true,
};

export function getAssetTypeDef(types: AssetTypeDef[], id: AssetCategory): AssetTypeDef {
  return types.find((item) => item.id === id) ?? FALLBACK_ASSET_TYPE;
}

/** 自定义类型的字段 / 属性 / 机构规则沿用其模板；找不到时回退到「其他资产」 */
export function getAssetTypeTemplate(
  types: AssetTypeDef[],
  id: AssetCategory,
): BuiltinAssetCategory {
  const found = types.find((item) => item.id === id);
  if (!found || !isBuiltinAssetCategory(found.template)) return 'other';
  return found.template;
}

export function getAssetTypeLabel(types: AssetTypeDef[], id: AssetCategory): string {
  return getAssetTypeDef(types, id).label;
}

export function getAssetCategoryMeta(types: AssetTypeDef[], id: AssetCategory): CategoryMeta {
  const def = types.find((item) => item.id === id);
  const template: BuiltinAssetCategory =
    def && isBuiltinAssetCategory(def.template) ? def.template : 'other';
  const base = ASSET_CATEGORIES[template];
  if (!def) return base;
  return { ...base, label: def.label, shortLabel: def.label };
}

export const ASSET_NATURE_ORDER: AssetNature[] = ['fixed', 'nonfixed'];

export const ASSET_NATURES: Record<AssetNature, CategoryMeta & { description: string }> = {
  fixed: {
    label: '固定资产',
    shortLabel: '固定',
    color: '#B5684A',
    soft: '#F8ECE6',
    icon: Building2,
    description: '房产、车辆等长期持有、不易快速变现的资产',
  },
  nonfixed: {
    label: '非固定资产',
    shortLabel: '非固定',
    color: '#1F6B54',
    soft: '#E6F0EB',
    icon: Wallet,
    description: '现金、存款、理财等金融资产',
  },
};

/** 未单独指定资产属性时的默认值：房产车辆模板默认固定资产，其余默认非固定资产 */
export function defaultAssetNature(template: BuiltinAssetCategory): AssetNature {
  return template === 'property' ? 'fixed' : 'nonfixed';
}

/** 按机构筛选时，展示与资产类型模板一致的机构建议 */
export const INSTITUTION_SUGGESTIONS: Record<BuiltinAssetCategory, string[]> = {
  cash: ['现金'],
  bank: ['招商银行', '工商银行', '建设银行', '农业银行', '中国银行', '交通银行', '邮储银行', '中信银行', '浦发银行', '民生银行'],
  ewallet: ['支付宝', '微信支付', '云闪付', 'Apple 钱包'],
  demandDeposit: ['招商银行', '工商银行', '建设银行', '农业银行', '中国银行', '交通银行', '微众银行', '网商银行'],
  timeDeposit: ['招商银行', '工商银行', '建设银行', '农业银行', '中国银行', '交通银行', '邮储银行', '中信银行', '浦发银行'],
  investment: ['蚂蚁财富', '天天基金', '腾讯理财通', '蛋卷基金', '且慢', '雪球基金', '招商证券', '中信证券', '华泰证券', '国泰君安'],
  property: [],
  receivable: ['个人', '亲友', '公司'],
  other: ['住房公积金管理中心', '社保个人账户', '个人'],
};

/** 返回一份可编辑的默认机构字典（每个类型独立数组；自定义类型沿用模板的默认机构） */
export function createDefaultInstitutions(
  assetTypes: AssetTypeDef[] = createDefaultAssetTypes(),
): InstitutionDictionary {
  return assetTypes.reduce((result, type) => {
    const template: BuiltinAssetCategory = isBuiltinAssetCategory(type.template)
      ? type.template
      : 'other';
    result[type.id] = [...INSTITUTION_SUGGESTIONS[template]];
    return result;
  }, {} as InstitutionDictionary);
}

export const LIABILITY_CATEGORY_ORDER: LiabilityCategory[] = [
  'mortgage',
  'car',
  'consumer',
  'creditcard',
  'installment',
  'personal',
  'other',
];

export const LIABILITY_CATEGORIES: Record<LiabilityCategory, CategoryMeta> = {
  mortgage: { label: '住房贷款', shortLabel: '房贷', color: '#1F6B54', soft: '#E6F0EB', icon: Home },
  car: { label: '汽车贷款', shortLabel: '车贷', color: '#3F6FA8', soft: '#EAF1F9', icon: Car },
  consumer: { label: '消费贷', shortLabel: '消费贷', color: '#B5684A', soft: '#F8ECE6', icon: ShoppingBag },
  creditcard: { label: '信用卡', shortLabel: '信用卡', color: '#7658A8', soft: '#F0EBF8', icon: CreditCard },
  installment: { label: '分期', shortLabel: '分期', color: '#3F7C78', soft: '#E8F3F1', icon: ReceiptText },
  personal: { label: '亲友借款', shortLabel: '亲友借款', color: '#B88327', soft: '#FAF1DF', icon: Users },
  other: { label: '其他负债', shortLabel: '其他负债', color: '#6F7A74', soft: '#EEF0ED', icon: CircleEllipsis },
};

export const CREDITOR_SUGGESTIONS: string[] = [
  '招商银行',
  '工商银行',
  '建设银行',
  '农业银行',
  '中国银行',
  '交通银行',
  '邮储银行',
  '微众银行',
  '支付宝',
  '微信支付',
  '亲友',
];

export const INCOME_CATEGORIES: string[] = ['工资', '奖金', '利息', '分红', '租金', '兼职', '其他'];

export interface PlanKindMeta extends CategoryMeta {
  /** 日历事件中的动作前缀，如「缴费：房租」 */
  calendarVerb: string;
  /** 行内按钮文案，如「已还款」 */
  doneLabel: string;
  /** 操作完成后的 Toast 文案 */
  doneToast: string;
  /** 是否为收入方向 */
  direction: 'income' | 'outflow';
}

export const PLAN_KIND_ORDER: PlanKind[] = ['expense', 'repayment', 'investment', 'income', 'other'];

export const PLAN_KINDS: Record<PlanKind, PlanKindMeta> = {
  expense: {
    label: '支出',
    shortLabel: '支出',
    color: '#C07A36',
    soft: '#FAEEE2',
    icon: ReceiptText,
    calendarVerb: '缴费',
    doneLabel: '已支出',
    doneToast: '已记录支出',
    direction: 'outflow',
  },
  repayment: {
    label: '还款',
    shortLabel: '还款',
    color: '#3F6FA8',
    soft: '#EAF1F9',
    icon: Landmark,
    calendarVerb: '还款',
    doneLabel: '已还款',
    doneToast: '已记录还款',
    direction: 'outflow',
  },
  investment: {
    label: '定投理财',
    shortLabel: '定投',
    color: '#7658A8',
    soft: '#F0EBF8',
    icon: TrendingUp,
    calendarVerb: '定投',
    doneLabel: '已执行',
    doneToast: '已记录定投',
    direction: 'outflow',
  },
  income: {
    label: '收入',
    shortLabel: '收入',
    color: '#1F6B54',
    soft: '#E6F0EB',
    icon: Banknote,
    calendarVerb: '收入',
    doneLabel: '已入账',
    doneToast: '已记录收入',
    direction: 'income',
  },
  other: {
    label: '其他',
    shortLabel: '其他',
    color: '#6F7A74',
    soft: '#EEF0ED',
    icon: Repeat,
    calendarVerb: '事项',
    doneLabel: '已完成',
    doneToast: '已完成事项',
    direction: 'outflow',
  },
};

export const CYCLE_ORDER: Cycle[] = ['weekly', 'monthly', 'quarterly', 'yearly'];

export const CYCLE_LABELS: Record<Cycle, string> = {
  weekly: '每周',
  monthly: '每月',
  quarterly: '每季度',
  yearly: '每年',
};

export const CYCLE_DESCRIPTIONS: Record<Cycle, string> = {
  weekly: '每 7 天重复一次',
  monthly: '每 1 个月重复一次',
  quarterly: '每 3 个月重复一次',
  yearly: '每 12 个月重复一次',
};

export const REMINDER_DAY_OPTIONS = [0, 1, 3, 7, 14, 30];

export const REMINDER_DEFAULT_OPTIONS = [0, 1, 3, 7, 14, 30];

export function reminderDaysLabel(days: number): string {
  return days <= 0 ? '当天提醒' : `提前 ${days} 天`;
}
