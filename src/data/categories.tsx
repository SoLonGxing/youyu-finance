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
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import type {
  AssetCategory,
  AssetNature,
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

export const ASSET_CATEGORY_ORDER: AssetCategory[] = [
  'cash',
  'bank',
  'ewallet',
  'demandDeposit',
  'timeDeposit',
  'investment',
  'insurance',
  'property',
  'receivable',
  'other',
];

export const ASSET_CATEGORIES: Record<AssetCategory, CategoryMeta> = {
  cash: { label: '现金', shortLabel: '现金', color: '#B88327', soft: '#FAF1DF', icon: Banknote },
  bank: { label: '银行卡', shortLabel: '银行卡', color: '#1F6B54', soft: '#E6F0EB', icon: Landmark },
  ewallet: { label: '电子钱包', shortLabel: '电子钱包', color: '#3F6FA8', soft: '#EAF1F9', icon: Smartphone },
  demandDeposit: { label: '活期存款', shortLabel: '活期', color: '#3F7C78', soft: '#E8F3F1', icon: PiggyBank },
  timeDeposit: { label: '定期存款', shortLabel: '定期', color: '#5B6C8F', soft: '#EEF1F7', icon: Hourglass },
  investment: { label: '投资理财', shortLabel: '投资理财', color: '#7658A8', soft: '#F0EBF8', icon: TrendingUp },
  insurance: { label: '保险', shortLabel: '保险', color: '#8A5A3B', soft: '#F5ECE3', icon: ShieldCheck },
  property: { label: '房产车辆', shortLabel: '房产车辆', color: '#B5684A', soft: '#F8ECE6', icon: Home },
  receivable: { label: '应收款', shortLabel: '应收款', color: '#4D855F', soft: '#EAF3EC', icon: HandCoins },
  other: { label: '其他资产', shortLabel: '其他资产', color: '#6F7A74', soft: '#EEF0ED', icon: Gem },
};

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

/** 未单独指定资产属性时的默认值：房产车辆默认固定资产，其余默认非固定资产 */
export function defaultAssetNature(category: AssetCategory): AssetNature {
  return category === 'property' ? 'fixed' : 'nonfixed';
}

/** 按机构筛选时，展示与资产类别一致的机构建议 */
export const INSTITUTION_SUGGESTIONS: Record<AssetCategory, string[]> = {
  cash: ['现金'],
  bank: ['招商银行', '工商银行', '建设银行', '农业银行', '中国银行', '交通银行', '邮储银行', '中信银行', '浦发银行', '民生银行'],
  ewallet: ['支付宝', '微信支付', '云闪付', 'Apple 钱包'],
  demandDeposit: ['招商银行', '工商银行', '建设银行', '农业银行', '中国银行', '交通银行', '微众银行', '网商银行'],
  timeDeposit: ['招商银行', '工商银行', '建设银行', '农业银行', '中国银行', '交通银行', '邮储银行', '中信银行', '浦发银行'],
  investment: ['蚂蚁财富', '天天基金', '腾讯理财通', '蛋卷基金', '且慢', '雪球基金', '招商证券', '中信证券', '华泰证券', '国泰君安'],
  insurance: ['中国人寿', '中国平安', '太平洋保险', '中国人保', '泰康保险', '友邦保险', '新华保险', '阳光保险', '众安保险'],
  property: [],
  receivable: ['个人', '亲友', '公司'],
  other: ['住房公积金管理中心', '社保个人账户', '个人'],
};

/** 返回一份可编辑的默认机构字典（每个类别独立数组，避免修改默认常量） */
export function createDefaultInstitutions(): InstitutionDictionary {
  return ASSET_CATEGORY_ORDER.reduce((result, category) => {
    result[category] = [...INSTITUTION_SUGGESTIONS[category]];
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
