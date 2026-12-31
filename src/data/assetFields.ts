import type { AssetCategory } from '../types';

export type AssetFieldKey =
  | 'cardLast4'
  | 'annualRate'
  | 'startDate'
  | 'costBasis'
  | 'purchaseDate'
  | 'maturityDate'
  | 'maturityInterest'
  | 'policyNumber'
  | 'insuranceType'
  | 'coverageAmount'
  | 'annualPremium'
  | 'premiumPeriod'
  | 'feeRate'
  | 'termMonths';

export interface AssetCategoryFormConfig {
  namePlaceholder: string;
  institutionLabel: string;
  institutionPlaceholder: string;
  balanceLabel: string;
  balanceHint: string;
  fields: AssetFieldKey[];
  labels: Partial<Record<AssetFieldKey, string>>;
  /** 有固定期限和利率的产品：按「本金 × 年利率 × 存期（单利）」自动计算到期利息 */
  autoInterest?: { principal: 'balance' | 'costBasis' };
}

export const ASSET_CATEGORY_FORM_CONFIG: Record<AssetCategory, AssetCategoryFormConfig> = {
  cash: {
    namePlaceholder: '例如：现金零钱、备用金',
    institutionLabel: '存放位置',
    institutionPlaceholder: '例如：随身钱包、家中',
    balanceLabel: '当前金额',
    balanceHint: '按你此刻手上的现金金额填写，之后可以随时更新。',
    fields: [],
    labels: {},
  },
  bank: {
    namePlaceholder: '例如：招商银行储蓄卡',
    institutionLabel: '发卡银行',
    institutionPlaceholder: '例如：招商银行',
    balanceLabel: '当前余额',
    balanceHint: '按你此刻看到的账户余额填写，之后可以随时更新。',
    fields: ['cardLast4'],
    labels: { cardLast4: '卡号尾号' },
  },
  ewallet: {
    namePlaceholder: '例如：支付宝余额、微信零钱',
    institutionLabel: '所属平台',
    institutionPlaceholder: '例如：支付宝、微信支付',
    balanceLabel: '账户余额',
    balanceHint: '按你此刻看到的钱包余额填写，之后可以随时更新。',
    fields: [],
    labels: {},
  },
  demandDeposit: {
    namePlaceholder: '例如：朝朝宝、活期存款',
    institutionLabel: '所属银行',
    institutionPlaceholder: '例如：招商银行',
    balanceLabel: '当前余额',
    balanceHint: '按你此刻看到的账户余额填写，之后可以随时更新。',
    fields: ['annualRate'],
    labels: { annualRate: '年利率' },
  },
  timeDeposit: {
    namePlaceholder: '例如：三年定期存款',
    institutionLabel: '所属银行',
    institutionPlaceholder: '例如：招商银行',
    balanceLabel: '本金',
    balanceHint: '填写存入的本金，到期利息会按本金、年利率和存期自动计算。',
    fields: ['termMonths', 'annualRate', 'startDate', 'maturityDate', 'maturityInterest'],
    labels: {
      termMonths: '存期',
      annualRate: '年利率',
      startDate: '起息日',
      maturityDate: '到期日',
      maturityInterest: '到期利息',
    },
    autoInterest: { principal: 'balance' },
  },
  investment: {
    namePlaceholder: '例如：指数基金组合、股票账户',
    institutionLabel: '平台 / 机构',
    institutionPlaceholder: '例如：蚂蚁财富、招商证券',
    balanceLabel: '当前市值',
    balanceHint: '填写这笔投资当前的市值或账户余额。',
    fields: ['costBasis', 'annualRate', 'startDate', 'maturityDate', 'maturityInterest', 'feeRate'],
    labels: {
      costBasis: '投入本金',
      annualRate: '年化收益率',
      startDate: '买入日期',
      maturityDate: '到期日',
      maturityInterest: '到期收益 / 利息',
      feeRate: '手续费率',
    },
    autoInterest: { principal: 'costBasis' },
  },
  insurance: {
    namePlaceholder: '例如：平安福重疾险、百万医疗险',
    institutionLabel: '保险公司',
    institutionPlaceholder: '例如：中国平安、中国人寿',
    balanceLabel: '保单现金价值',
    balanceHint: '填写当前退保可拿回的现金价值（或账户价值），计入总资产；不确定可填 0。',
    fields: [
      'insuranceType',
      'policyNumber',
      'coverageAmount',
      'annualPremium',
      'premiumPeriod',
      'startDate',
      'maturityDate',
      'costBasis',
    ],
    labels: {
      insuranceType: '险种类型',
      policyNumber: '保单号',
      coverageAmount: '保额',
      annualPremium: '年缴保费',
      premiumPeriod: '缴费期间',
      startDate: '生效日期',
      maturityDate: '保障到期日',
      costBasis: '已交保费',
    },
  },
  property: {
    namePlaceholder: '例如：自住房产、家用车',
    institutionLabel: '归属 / 机构',
    institutionPlaceholder: '例如：个人、家庭共有',
    balanceLabel: '当前估值',
    balanceHint: '按当前市场价值估算，可随时修改。',
    fields: ['costBasis', 'purchaseDate'],
    labels: { costBasis: '购入价格', purchaseDate: '购入日期' },
  },
  receivable: {
    namePlaceholder: '例如：借给朋友的周转款、应收货款',
    institutionLabel: '欠款人 / 机构',
    institutionPlaceholder: '例如：亲友、公司',
    balanceLabel: '应收金额',
    balanceHint: '填写对方目前还欠你的金额。',
    fields: ['maturityDate', 'maturityInterest'],
    labels: { maturityDate: '约定还款日', maturityInterest: '预计利息' },
  },
  other: {
    namePlaceholder: '例如：住房公积金、社保账户',
    institutionLabel: '所属机构 / 来源',
    institutionPlaceholder: '例如：住房公积金管理中心',
    balanceLabel: '当前估值',
    balanceHint: '按当前可确认的金额填写，之后可以随时更新。',
    fields: [],
    labels: {},
  },
};

export function assetAutoInterestPrincipal(
  category: AssetCategory,
): 'balance' | 'costBasis' | null {
  return ASSET_CATEGORY_FORM_CONFIG[category].autoInterest?.principal ?? null;
}

export function assetCategorySupports(category: AssetCategory, field: AssetFieldKey): boolean {
  return ASSET_CATEGORY_FORM_CONFIG[category].fields.includes(field);
}

export function assetFieldLabel(
  category: AssetCategory,
  field: AssetFieldKey,
  fallback: string,
): string {
  return ASSET_CATEGORY_FORM_CONFIG[category].labels[field] ?? fallback;
}
