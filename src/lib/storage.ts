import type {
  AppData,
  AppSettings,
  Asset,
  AssetCategory,
  AssetNature,
  Cycle,
  FlowRecord,
  InstitutionDictionary,
  Liability,
  LiabilityCategory,
  Plan,
  PlanKind,
  RecordSource,
  StockDividend,
  StockTrade,
} from '../types';
import { createEmptyData, createSampleData, DEFAULT_SETTINGS } from '../data/sample';
import {
  ASSET_CATEGORY_ORDER,
  createDefaultInstitutions,
  defaultAssetNature,
} from '../data/categories';
import { assetAutoInterestPrincipal } from '../data/assetFields';
import { calcSimpleInterest } from './interest';
import {
  addDaysKey,
  DEFAULT_MATURITY_DATE,
  fromDateKey,
  isValidDateKey,
  normalizeTime,
  nowIso,
  todayKey,
} from './date';
import { roundMoney } from './money';

export const STORAGE_KEY = 'youyu-finance:data:v1';

const ASSET_NATURES: readonly AssetNature[] = ['fixed', 'nonfixed'];
const LIABILITY_CATEGORIES: readonly LiabilityCategory[] = [
  'mortgage',
  'car',
  'consumer',
  'creditcard',
  'installment',
  'personal',
  'other',
];
const PLAN_KINDS: readonly PlanKind[] = ['expense', 'repayment', 'investment', 'income', 'other'];
const CYCLES: readonly Cycle[] = ['weekly', 'monthly', 'quarterly', 'yearly'];
const RECORD_SOURCES: readonly RecordSource[] = ['manual', 'plan'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asBoolean(value: unknown, fallback = false): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function asNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value.replace(/[,，\s]/g, ''));
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function asEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

function asNullableString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

function uniqueId(rawId: unknown, prefix: string, index: number, seen: Set<string>): string {
  const base = asString(rawId).trim() || `${prefix}_${index + 1}`;
  let id = base;
  let n = 2;
  while (seen.has(id)) {
    id = `${base}_${n}`;
    n += 1;
  }
  seen.add(id);
  return id;
}

function parseSettings(raw: unknown): AppSettings {
  if (!isRecord(raw)) return { ...DEFAULT_SETTINGS };
  return {
    browserNotifyEnabled: asBoolean(raw.browserNotifyEnabled, DEFAULT_SETTINGS.browserNotifyEnabled),
    defaultReminderDays: clamp(Math.round(asNumber(raw.defaultReminderDays, DEFAULT_SETTINGS.defaultReminderDays)), 0, 30),
    reminderTime: normalizeTime(asString(raw.reminderTime, DEFAULT_SETTINGS.reminderTime)),
    privacyMode: asBoolean(raw.privacyMode, DEFAULT_SETTINGS.privacyMode),
  };
}

/** 兼容旧版自定义资产类型：把自定义类型 id 映射回它使用的内置模板 */
function parseLegacyAssetTypeTemplates(raw: unknown): Map<string, AssetCategory> {
  const result = new Map<string, AssetCategory>();
  if (!Array.isArray(raw)) return result;
  const builtin = new Set<string>(ASSET_CATEGORY_ORDER);
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const id = asString(item.id).trim();
    if (!id || builtin.has(id)) continue;
    const template = asString(item.template).trim();
    if ((ASSET_CATEGORY_ORDER as readonly string[]).includes(template)) {
      result.set(id, template as AssetCategory);
    }
  }
  return result;
}

/** 解析机构字典：缺失类别使用默认机构；显式空数组表示用户删空了这个类别 */
function parseInstitutions(raw: unknown): InstitutionDictionary {
  const result = createDefaultInstitutions();
  if (!isRecord(raw)) return result;
  for (const category of ASSET_CATEGORY_ORDER) {
    const value = raw[category];
    if (!Array.isArray(value)) continue;
    const names = value
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim())
      .filter(Boolean);
    result[category] = Array.from(new Set(names));
  }
  return result;
}

function validOptionalDateKey(value: unknown): string {
  const raw = asString(value).trim();
  return isValidDateKey(raw) ? raw : '';
}

function normalizeRate(value: unknown): number {
  const rate = asNumber(value, 0);
  return Math.max(0, Math.min(100, Math.round(rate * 10000) / 10000));
}

function parseStockTrades(raw: unknown, fallbackTime: string): StockTrade[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: StockTrade[] = [];
  raw.forEach((entry, index) => {
    if (!isRecord(entry)) return;
    const date = validOptionalDateKey(entry.date);
    const shares = Math.max(0, Math.round(asNumber(entry.shares, 0) * 10000) / 10000);
    const price = Math.max(0, Math.round(asNumber(entry.price, 0) * 10000) / 10000);
    if (!date || shares <= 0) return;
    result.push({
      id: uniqueId(entry.id, 'trade', index, seen),
      side: asEnum(entry.side, ['buy', 'sell'] as const, 'buy'),
      date,
      shares,
      price,
      note: asString(entry.note),
      createdAt: asString(entry.createdAt, fallbackTime),
    });
  });
  return result;
}

function parseStockDividends(raw: unknown, fallbackTime: string): StockDividend[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: StockDividend[] = [];
  raw.forEach((entry, index) => {
    if (!isRecord(entry)) return;
    const date = validOptionalDateKey(entry.date);
    const amount = Math.max(0, roundMoney(asNumber(entry.amount, 0)));
    if (!date || amount <= 0) return;
    result.push({
      id: uniqueId(entry.id, 'dividend', index, seen),
      date,
      amount,
      note: asString(entry.note),
      createdAt: asString(entry.createdAt, fallbackTime),
    });
  });
  return result;
}

/** 解析并规范化任意来源的数据（localStorage 或导入的 JSON 备份）；格式不合法时抛出中文错误 */
export function parseAppData(raw: unknown): AppData {
  if (!isRecord(raw)) {
    throw new Error('备份文件格式不正确：顶层应为 JSON 对象');
  }
  const { assets, liabilities, plans, records } = raw;
  if (!Array.isArray(assets) || !Array.isArray(liabilities) || !Array.isArray(plans) || !Array.isArray(records)) {
    throw new Error('备份文件格式不正确：缺少资产、负债、周期计划或流水数据');
  }

  const fallbackTime = nowIso();
  const today = todayKey();
  const legacyAssetTypeTemplates = parseLegacyAssetTypeTemplates(raw.assetTypes);

  const assetIds = new Set<string>();
  const parsedAssets: Asset[] = assets.map((item, index) => {
    if (!isRecord(item)) throw new Error(`资产第 ${index + 1} 条格式不正确`);
    const name = asString(item.name).trim();
    if (!name) throw new Error(`资产第 ${index + 1} 条缺少名称`);
    const createdAt = asString(item.createdAt, fallbackTime);
    // 旧数据 / 旧备份里的 deposit（原「存款 / 稳健」）归入活期存款；旧自定义类型映射回模板；未知类型回退到其他资产
    const rawCategory =
      item.category === 'deposit' ? 'demandDeposit' : asString(item.category).trim();
    const category: AssetCategory = (ASSET_CATEGORY_ORDER as readonly string[]).includes(rawCategory)
      ? (rawCategory as AssetCategory)
      : (legacyAssetTypeTemplates.get(rawCategory) ?? 'other');
    const rawMaturityDate = asString(item.maturityDate).trim();
    // 旧数据 / 旧备份没有到期日字段：默认 9999-12-31（活期等无到期日产品）
    const maturityDate = isValidDateKey(rawMaturityDate) ? rawMaturityDate : DEFAULT_MATURITY_DATE;
    const balance =
      category === 'bank' ? 0 : Math.max(0, roundMoney(asNumber(item.balance, 0)));
    const annualRate = normalizeRate(item.annualRate);
    const startDate = validOptionalDateKey(item.startDate);
    const costBasis = Math.max(0, roundMoney(asNumber(item.costBasis, 0)));
    let maturityInterest = Math.max(0, roundMoney(asNumber(item.maturityInterest, 0)));
    // 定期存款 / 投资理财：有固定期限和利率时，到期利息按单利自动计算
    const autoPrincipal = assetAutoInterestPrincipal(category);
    if (autoPrincipal) {
      const calc = calcSimpleInterest(
        autoPrincipal === 'balance' ? balance : costBasis,
        annualRate,
        startDate,
        maturityDate,
      );
      if (calc) maturityInterest = calc.interest;
    }
    return {
      id: uniqueId(item.id, 'asset', index, assetIds),
      name,
      category,
      // 旧数据 / 旧备份没有 nature 字段：房产车辆默认固定资产，其余默认非固定资产
      nature: asEnum(item.nature, ASSET_NATURES, defaultAssetNature(category)),
      institution: asString(item.institution).trim() || '未注明机构',
      // 银行卡只记录卡片本身，不记录卡内余额；旧数据里的银行卡余额一并归零
      balance,
      maturityDate,
      maturityInterest,
      cardLast4: asString(item.cardLast4).trim().slice(0, 4),
      annualRate,
      termMonths: clamp(Math.round(asNumber(item.termMonths, 0)), 0, 600),
      startDate,
      costBasis,
      purchaseDate: validOptionalDateKey(item.purchaseDate),
      policyNumber: asString(item.policyNumber).trim(),
      insuranceType: asString(item.insuranceType).trim(),
      coverageAmount: Math.max(0, roundMoney(asNumber(item.coverageAmount, 0))),
      annualPremium: Math.max(0, roundMoney(asNumber(item.annualPremium, 0))),
      premiumPeriod: asString(item.premiumPeriod).trim(),
      feeRate: normalizeRate(item.feeRate),
      trades: parseStockTrades(item.trades, fallbackTime),
      dividends: parseStockDividends(item.dividends, fallbackTime),
      note: asString(item.note),
      createdAt,
      updatedAt: asString(item.updatedAt, createdAt) || fallbackTime,
    };
  });

  const liabilityIds = new Set<string>();
  const parsedLiabilities: Liability[] = liabilities.map((item, index) => {
    if (!isRecord(item)) throw new Error(`负债第 ${index + 1} 条格式不正确`);
    const name = asString(item.name).trim();
    if (!name) throw new Error(`负债第 ${index + 1} 条缺少名称`);
    const createdAt = asString(item.createdAt, fallbackTime);
    return {
      id: uniqueId(item.id, 'liability', index, liabilityIds),
      name,
      category: asEnum(item.category, LIABILITY_CATEGORIES, 'other'),
      creditor: asString(item.creditor).trim() || '未注明债权方',
      balance: Math.max(0, roundMoney(asNumber(item.balance, 0))),
      monthlyPayment: Math.max(0, roundMoney(asNumber(item.monthlyPayment, 0))),
      dueDay: clamp(Math.round(asNumber(item.dueDay, 1)), 1, 31),
      note: asString(item.note),
      createdAt,
      updatedAt: asString(item.updatedAt, createdAt) || fallbackTime,
    };
  });

  const planIds = new Set<string>();
  const parsedPlans: Plan[] = plans.map((item, index) => {
    if (!isRecord(item)) throw new Error(`周期计划第 ${index + 1} 条格式不正确`);
    const name = asString(item.name).trim();
    if (!name) throw new Error(`周期计划第 ${index + 1} 条缺少名称`);
    const cycle = asEnum(item.cycle, CYCLES, 'monthly');
    const rawDate = asString(item.nextDate);
    const nextDate = isValidDateKey(rawDate) ? rawDate : addDaysKey(today, 1);
    const anchorDay =
      cycle === 'weekly'
        ? null
        : clamp(Math.round(asNumber(item.anchorDay, fromDateKey(nextDate).getDate())), 1, 31);
    const createdAt = asString(item.createdAt, fallbackTime);
    return {
      id: uniqueId(item.id, 'plan', index, planIds),
      name,
      kind: asEnum(item.kind, PLAN_KINDS, 'expense'),
      amount: Math.max(0, roundMoney(asNumber(item.amount, 0))),
      cycle,
      nextDate,
      anchorDay,
      reminderEnabled: asBoolean(item.reminderEnabled, true),
      reminderDays: clamp(Math.round(asNumber(item.reminderDays, DEFAULT_SETTINGS.defaultReminderDays)), 0, 30),
      linkedLiabilityId: asNullableString(item.linkedLiabilityId),
      note: asString(item.note),
      createdAt,
      updatedAt: asString(item.updatedAt, createdAt) || fallbackTime,
    };
  });

  const recordIds = new Set<string>();
  const parsedRecords: FlowRecord[] = records.map((item, index) => {
    if (!isRecord(item)) throw new Error(`流水第 ${index + 1} 条格式不正确`);
    const kind = asEnum(item.kind, PLAN_KINDS, 'income');
    const source = asEnum(item.source, RECORD_SOURCES, 'manual');
    const rawDate = asString(item.date);
    const date = isValidDateKey(rawDate) ? rawDate : today;
    return {
      id: uniqueId(item.id, 'record', index, recordIds),
      kind,
      amount: Math.max(0, roundMoney(asNumber(item.amount, 0))),
      date,
      category: asString(item.category) || (kind === 'income' ? '其他' : ''),
      source,
      planId: asNullableString(item.planId),
      planName: asNullableString(item.planName),
      dueDate: asNullableString(item.dueDate),
      note: asString(item.note),
      createdAt: asString(item.createdAt, fallbackTime) || fallbackTime,
    };
  });

  return {
    version: 1,
    assets: parsedAssets,
    liabilities: parsedLiabilities,
    plans: parsedPlans,
    records: parsedRecords,
    institutions: parseInstitutions(raw.institutions),
    settings: parseSettings(raw.settings),
  };
}

/** 从 localStorage 读取；首次打开或数据损坏时返回示例数据 */
export function loadData(): AppData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSampleData();
    return parseAppData(JSON.parse(raw) as unknown);
  } catch (error) {
    console.warn('[有余] 读取本地数据失败，已回退到示例数据。', error);
    return createSampleData();
  }
}

export function saveData(data: AppData): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (error) {
    console.warn('[有余] 保存本地数据失败（可能是浏览器存储空间不足或被禁用）。', error);
    return false;
  }
}

/** 解析导入的备份文本，格式错误时抛出可直接展示给用户的错误 */
export function parseBackupText(text: string): AppData {
  let raw: unknown;
  try {
    raw = JSON.parse(text) as unknown;
  } catch {
    throw new Error('文件不是有效的 JSON 格式');
  }
  return parseAppData(raw);
}

export function createEmptyAppData(): AppData {
  return createEmptyData();
}
