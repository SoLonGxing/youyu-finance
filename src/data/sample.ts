import type { AppData, AppSettings } from '../types';
import { addDaysKey, DEFAULT_MATURITY_DATE, nextDateForDay, toDateKey } from '../lib/date';

export const DEFAULT_SETTINGS: AppSettings = {
  browserNotifyEnabled: false,
  defaultReminderDays: 3,
  reminderTime: '09:00',
  privacyMode: false,
};

function anchorOf(dateKey: string): number {
  return Number(dateKey.slice(8, 10));
}

function isoDaysAgo(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

export function createEmptyData(): AppData {
  return {
    version: 1,
    assets: [],
    liabilities: [],
    plans: [],
    records: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

/**
 * 示例数据：日期全部相对「今天」生成，保证无论哪天打开都有近期待办与提醒。
 * 资产合计 ¥1,854,700；负债合计 ¥623,200；净资产 ¥1,231,500。
 */
export function createSampleData(now: Date = new Date()): AppData {
  const today = toDateKey(now);
  const nowIso = now.toISOString();

  const assets: AppData['assets'] = [
    {
      id: 'asset_cmb_savings',
      name: '招商银行储蓄卡',
      category: 'bank',
      nature: 'nonfixed',
      institution: '招商银行',
      balance: 86500,
      maturityDate: DEFAULT_MATURITY_DATE,
      maturityInterest: 0,
      note: '工资卡 · 尾号 8821',
      createdAt: isoDaysAgo(40),
      updatedAt: isoDaysAgo(1),
    },
    {
      id: 'asset_cmb_zhaozhao',
      name: '朝朝宝',
      category: 'demandDeposit',
      nature: 'nonfixed',
      institution: '招商银行',
      balance: 20000,
      maturityDate: DEFAULT_MATURITY_DATE,
      maturityInterest: 0,
      note: '活钱管理，随取随用',
      createdAt: isoDaysAgo(38),
      updatedAt: isoDaysAgo(2),
    },
    {
      id: 'asset_alipay',
      name: '支付宝余额',
      category: 'ewallet',
      nature: 'nonfixed',
      institution: '支付宝',
      balance: 12800,
      maturityDate: DEFAULT_MATURITY_DATE,
      maturityInterest: 0,
      note: '日常消费与自动扣款',
      createdAt: isoDaysAgo(36),
      updatedAt: isoDaysAgo(1),
    },
    {
      id: 'asset_cash',
      name: '现金零钱',
      category: 'cash',
      nature: 'nonfixed',
      institution: '现金',
      balance: 1200,
      maturityDate: DEFAULT_MATURITY_DATE,
      maturityInterest: 0,
      note: '随身备用金',
      createdAt: isoDaysAgo(30),
      updatedAt: isoDaysAgo(10),
    },
    {
      id: 'asset_fund_index',
      name: '指数基金组合',
      category: 'investment',
      nature: 'nonfixed',
      institution: '蚂蚁财富',
      balance: 45600,
      maturityDate: DEFAULT_MATURITY_DATE,
      maturityInterest: 0,
      note: '每周定投，长期持有',
      createdAt: isoDaysAgo(50),
      updatedAt: isoDaysAgo(1),
    },
    {
      id: 'asset_fund_housing',
      name: '住房公积金',
      category: 'other',
      nature: 'nonfixed',
      institution: '住房公积金管理中心',
      balance: 38600,
      maturityDate: DEFAULT_MATURITY_DATE,
      maturityInterest: 0,
      note: '个人公积金账户余额',
      createdAt: isoDaysAgo(45),
      updatedAt: isoDaysAgo(5),
    },
    {
      id: 'asset_home',
      name: '自住房产估值',
      category: 'property',
      nature: 'fixed',
      institution: '个人',
      balance: 1650000,
      maturityDate: DEFAULT_MATURITY_DATE,
      maturityInterest: 0,
      note: '按周边成交均价估算，可随时修改',
      createdAt: isoDaysAgo(60),
      updatedAt: isoDaysAgo(20),
    },
  ];

  const liabilities: AppData['liabilities'] = [
    {
      id: 'liab_mortgage',
      name: '住房贷款',
      category: 'mortgage',
      creditor: '招商银行',
      balance: 620000,
      monthlyPayment: 3680,
      dueDay: 15,
      note: '剩余本金为估算值，可随时手动更新',
      createdAt: isoDaysAgo(60),
      updatedAt: isoDaysAgo(3),
    },
    {
      id: 'liab_creditcard',
      name: '信用卡账单',
      category: 'creditcard',
      creditor: '招商银行信用卡',
      balance: 3200,
      monthlyPayment: 1600,
      dueDay: 20,
      note: '本月账单，分期偿还中',
      createdAt: isoDaysAgo(20),
      updatedAt: isoDaysAgo(2),
    },
  ];

  const repaymentDate = nextDateForDay(15, today);
  const rentDate = addDaysKey(today, 2);
  const dcaDate = addDaysKey(today, 4);
  const phoneDate = addDaysKey(today, 6);
  const videoDate = addDaysKey(today, 9);
  const salaryDate = addDaysKey(today, 10);
  const gymDate = addDaysKey(today, 15);
  const propertyFeeDate = addDaysKey(today, 25);
  const insuranceDate = addDaysKey(today, 40);

  const plans: AppData['plans'] = [
    {
      id: 'plan_rent',
      name: '房租',
      kind: 'expense',
      amount: 3200,
      cycle: 'monthly',
      nextDate: rentDate,
      anchorDay: anchorOf(rentDate),
      reminderEnabled: true,
      reminderDays: 3,
      linkedLiabilityId: null,
      note: '每月固定房租',
      createdAt: isoDaysAgo(40),
      updatedAt: nowIso,
    },
    {
      id: 'plan_dca',
      name: '指数基金定投',
      kind: 'investment',
      amount: 2000,
      cycle: 'monthly',
      nextDate: dcaDate,
      anchorDay: anchorOf(dcaDate),
      reminderEnabled: true,
      reminderDays: 1,
      linkedLiabilityId: null,
      note: '从招商银行储蓄卡扣款',
      createdAt: isoDaysAgo(35),
      updatedAt: nowIso,
    },
    {
      id: 'plan_phone',
      name: '手机话费',
      kind: 'expense',
      amount: 59,
      cycle: 'monthly',
      nextDate: phoneDate,
      anchorDay: anchorOf(phoneDate),
      reminderEnabled: true,
      reminderDays: 2,
      linkedLiabilityId: null,
      note: '自动扣款',
      createdAt: isoDaysAgo(32),
      updatedAt: nowIso,
    },
    {
      id: 'plan_video',
      name: '视频网站会员',
      kind: 'expense',
      amount: 25,
      cycle: 'monthly',
      nextDate: videoDate,
      anchorDay: anchorOf(videoDate),
      reminderEnabled: true,
      reminderDays: 1,
      linkedLiabilityId: null,
      note: '月度订阅',
      createdAt: isoDaysAgo(31),
      updatedAt: nowIso,
    },
    {
      id: 'plan_salary',
      name: '工资',
      kind: 'income',
      amount: 18000,
      cycle: 'monthly',
      nextDate: salaryDate,
      anchorDay: anchorOf(salaryDate),
      reminderEnabled: true,
      reminderDays: 0,
      linkedLiabilityId: null,
      note: '每月发薪日',
      createdAt: isoDaysAgo(30),
      updatedAt: nowIso,
    },
    {
      id: 'plan_gym',
      name: '健身房月卡',
      kind: 'expense',
      amount: 199,
      cycle: 'monthly',
      nextDate: gymDate,
      anchorDay: anchorOf(gymDate),
      reminderEnabled: true,
      reminderDays: 3,
      linkedLiabilityId: null,
      note: '',
      createdAt: isoDaysAgo(28),
      updatedAt: nowIso,
    },
    {
      id: 'plan_property_fee',
      name: '物业费',
      kind: 'expense',
      amount: 360,
      cycle: 'quarterly',
      nextDate: propertyFeeDate,
      anchorDay: anchorOf(propertyFeeDate),
      reminderEnabled: true,
      reminderDays: 7,
      linkedLiabilityId: null,
      note: '按季度缴纳',
      createdAt: isoDaysAgo(26),
      updatedAt: nowIso,
    },
    {
      id: 'plan_insurance',
      name: '商业医疗险',
      kind: 'expense',
      amount: 2400,
      cycle: 'yearly',
      nextDate: insuranceDate,
      anchorDay: anchorOf(insuranceDate),
      reminderEnabled: true,
      reminderDays: 14,
      linkedLiabilityId: null,
      note: '年度保费',
      createdAt: isoDaysAgo(25),
      updatedAt: nowIso,
    },
    {
      id: 'plan_mortgage',
      name: '住房贷款还款',
      kind: 'repayment',
      amount: 3680,
      cycle: 'monthly',
      nextDate: repaymentDate,
      anchorDay: 15,
      reminderEnabled: true,
      reminderDays: 3,
      linkedLiabilityId: 'liab_mortgage',
      note: '每月自动扣款',
      createdAt: isoDaysAgo(60),
      updatedAt: nowIso,
    },
  ];

  const records: AppData['records'] = [
    {
      id: 'rec_salary_sample',
      kind: 'income',
      amount: 18000,
      date: today,
      category: '工资',
      source: 'manual',
      planId: null,
      planName: null,
      dueDate: null,
      note: '本月工资到账',
      createdAt: nowIso,
    },
    {
      id: 'rec_dividend_sample',
      kind: 'income',
      amount: 320,
      date: addDaysKey(today, -2),
      category: '分红',
      source: 'manual',
      planId: null,
      planName: null,
      dueDate: null,
      note: '指数基金现金分红',
      createdAt: isoDaysAgo(2),
    },
  ];

  return {
    version: 1,
    assets,
    liabilities,
    plans,
    records,
    settings: { ...DEFAULT_SETTINGS },
  };
}
