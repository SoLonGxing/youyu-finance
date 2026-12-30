import type {
  AppData,
  AppSettings,
  Asset,
  AssetNature,
  AssetTypeDef,
  Cycle,
  FlowRecord,
  InstitutionDictionary,
  Liability,
  LiabilityCategory,
  Plan,
  PlanKind,
  RecordSource,
} from '../types';
import { createEmptyData, createSampleData, DEFAULT_SETTINGS } from '../data/sample';
import {
  createDefaultAssetTypes,
  createDefaultInstitutions,
  defaultAssetNature,
  getAssetTypeTemplate,
  isBuiltinAssetCategory,
} from '../data/categories';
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

/** 解析资产类型：旧备份缺省补默认 9 类；内置类型保留固定 id 与顺序，自定义类型按模板恢复 */
function parseAssetTypes(raw: unknown): AssetTypeDef[] {
  const defaults = createDefaultAssetTypes();
  if (!Array.isArray(raw)) return defaults;
  const seen = new Set<string>();
  const labelOverrides = new Map<string, string>();
  const customTypes: AssetTypeDef[] = [];
  let customIndex = 0;
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const id = asString(item.id).trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const label = asString(item.label).trim().slice(0, 30);
    if (isBuiltinAssetCategory(id)) {
      if (label) labelOverrides.set(id, label);
      continue;
    }
    customIndex += 1;
    const template = isBuiltinAssetCategory(item.template) ? item.template : 'other';
    customTypes.push({
      id,
      label: label || `自定义类型${customIndex}`,
      template,
      builtin: false,
    });
  }
  const builtinTypes = defaults.map((item) => ({
    ...item,
    label: labelOverrides.get(item.id) ?? item.label,
  }));
  return [...builtinTypes, ...customTypes];
}

/** 解析机构字典：缺失类型使用默认机构；显式空数组表示用户删空了这个类型 */
function parseInstitutions(raw: unknown, assetTypes: AssetTypeDef[]): InstitutionDictionary {
  const result = createDefaultInstitutions(assetTypes);
  if (!isRecord(raw)) return result;
  for (const type of assetTypes) {
    if (!(type.id in raw)) continue;
    const value = raw[type.id];
    if (!Array.isArray(value)) continue;
    const names = value
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim())
      .filter(Boolean);
    result[type.id] = Array.from(new Set(names));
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
  const assetTypes = parseAssetTypes(raw.assetTypes);
  const allowedCategories = new Set(assetTypes.map((type) => type.id));

  const assetIds = new Set<string>();
  const parsedAssets: Asset[] = assets.map((item, index) => {
    if (!isRecord(item)) throw new Error(`资产第 ${index + 1} 条格式不正确`);
    const name = asString(item.name).trim();
    if (!name) throw new Error(`资产第 ${index + 1} 条缺少名称`);
    const createdAt = asString(item.createdAt, fallbackTime);
    // 旧数据 / 旧备份里的 deposit（原「存款 / 稳健」）归入活期存款；未知类型回退到其他资产
    const rawCategory =
      item.category === 'deposit' ? 'demandDeposit' : asString(item.category).trim();
    const category = allowedCategories.has(rawCategory) ? rawCategory : 'other';
    const template = getAssetTypeTemplate(assetTypes, category);
    const rawMaturityDate = asString(item.maturityDate).trim();
    // 旧数据 / 旧备份没有到期日字段：默认 9999-12-31（活期等无到期日产品）
    const maturityDate = isValidDateKey(rawMaturityDate) ? rawMaturityDate : DEFAULT_MATURITY_DATE;
    return {
      id: uniqueId(item.id, 'asset', index, assetIds),
      name,
      category,
      // 旧数据 / 旧备份没有 nature 字段：按类型模板取默认值（房产车辆默认固定资产）
      nature: asEnum(item.nature, ASSET_NATURES, defaultAssetNature(template)),
      institution: asString(item.institution).trim() || '未注明机构',
      balance: Math.max(0, roundMoney(asNumber(item.balance, 0))),
      maturityDate,
      maturityInterest: Math.max(0, roundMoney(asNumber(item.maturityInterest, 0))),
      cardLast4: asString(item.cardLast4).trim().slice(0, 4),
      annualRate: normalizeRate(item.annualRate),
      startDate: validOptionalDateKey(item.startDate),
      costBasis: Math.max(0, roundMoney(asNumber(item.costBasis, 0))),
      purchaseDate: validOptionalDateKey(item.purchaseDate),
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
    assetTypes,
    institutions: parseInstitutions(raw.institutions, assetTypes),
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
