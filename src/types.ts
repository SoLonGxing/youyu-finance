export type AssetCategory =
  | 'cash'
  | 'bank'
  | 'ewallet'
  | 'demandDeposit'
  | 'timeDeposit'
  | 'investment'
  | 'insurance'
  | 'property'
  | 'receivable'
  | 'other';

/** 资产属性：固定资产（房产、车辆等）或非固定资产（现金、存款、理财等） */
export type AssetNature = 'fixed' | 'nonfixed';

/** 股票 / 投资理财买卖方向 */
export type TradeSide = 'buy' | 'sell';

/** 股票买卖交易记录 */
export interface StockTrade {
  id: string;
  side: TradeSide;
  /** 交易日期 YYYY-MM-DD */
  date: string;
  /** 股数（支持小数） */
  shares: number;
  /** 成交价（元 / 股） */
  price: number;
  note: string;
  createdAt: string;
}

export interface StockTradeInput {
  side: TradeSide;
  date: string;
  shares: number;
  price: number;
  note: string;
}

/** 股票分红记录（现金分红） */
export interface StockDividend {
  id: string;
  /** 到账日期 YYYY-MM-DD */
  date: string;
  /** 分红金额（元） */
  amount: number;
  note: string;
  createdAt: string;
}

export interface StockDividendInput {
  date: string;
  amount: number;
  note: string;
}

export type LiabilityCategory =
  | 'mortgage'
  | 'car'
  | 'consumer'
  | 'creditcard'
  | 'installment'
  | 'personal'
  | 'other';

export type PlanKind = 'expense' | 'repayment' | 'investment' | 'income' | 'other';
export type RecordKind = PlanKind;
export type RecordSource = 'manual' | 'plan';
export type Cycle = 'weekly' | 'monthly' | 'quarterly' | 'yearly';
export type Page =
  | 'dashboard'
  | 'assets'
  | 'liabilities'
  | 'plans'
  | 'records'
  | 'settings'
  /** 隐藏详情页（不在侧边栏 / 底部导航中），通过 #/assets/:id 进入 */
  | 'asset-detail'
  /** 隐藏负债详情页（不在侧边栏 / 底部导航中），通过 #/liabilities/:id 进入 */
  | 'liability-detail';

export interface Asset {
  id: string;
  name: string;
  category: AssetCategory;
  /** 资产属性：固定资产 / 非固定资产 */
  nature: AssetNature;
  /** 具体银行 / 理财公司 / 机构，资产筛选的重要维度 */
  institution: string;
  balance: number;
  /** 到期日 YYYY-MM-DD；活期等没有到期日的产品可用 9999-12-31 表示无到期日 */
  maturityDate: string;
  /** 到期利息（元）；定期存款、投资理财按本金 × 年利率 × 存期自动计算（单利） */
  maturityInterest: number;
  /** 银行卡卡号尾号（可选，银行卡类别） */
  cardLast4: string;
  /** 年利率 / 年化收益率（%），活期、定期、投资理财使用 */
  annualRate: number;
  /** 存期（自然月数，定期存款；0 表示未选择 / 自定义，不联动日期） */
  termMonths: number;
  /** 起息日 / 买入日期 YYYY-MM-DD（定期存款、投资理财）；不适用时为空字符串 */
  startDate: string;
  /** 投入本金 / 购入成本（投资理财、房产车辆）；不适用时为 0 */
  costBasis: number;
  /** 购入日期 YYYY-MM-DD（房产车辆）；不适用时为空字符串 */
  purchaseDate: string;
  /** 保单号（保险）；不适用时为空字符串 */
  policyNumber: string;
  /** 险种类型（保险）：重疾险 / 医疗险 / 寿险 / 意外险 / 年金险 / 财产险 / 其他 */
  insuranceType: string;
  /** 保额（保险，不计入资产总额） */
  coverageAmount: number;
  /** 年缴保费（保险） */
  annualPremium: number;
  /** 缴费期间（保险），如 20 年 / 一次性 / 终身 */
  premiumPeriod: string;
  /** 手续费率（%，投资理财）：股票每笔买卖手续费 = 成交金额 × 手续费率 */
  feeRate: number;
  /** 股票买卖交易记录（投资理财） */
  trades: StockTrade[];
  /** 股票分红记录（投资理财） */
  dividends: StockDividend[];
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface AssetInput {
  name: string;
  category: AssetCategory;
  nature: AssetNature;
  institution: string;
  balance: number;
  maturityDate: string;
  maturityInterest: number;
  cardLast4: string;
  annualRate: number;
  termMonths: number;
  startDate: string;
  costBasis: number;
  purchaseDate: string;
  policyNumber: string;
  insuranceType: string;
  coverageAmount: number;
  annualPremium: number;
  premiumPeriod: string;
  feeRate: number;
  note: string;
}

/** 按资产类别维护的机构字典（可编辑；旧备份缺少时使用默认字典） */
export type InstitutionDictionary = Record<AssetCategory, string[]>;

export interface Liability {
  id: string;
  name: string;
  category: LiabilityCategory;
  /** 债权方 / 机构 */
  creditor: string;
  /** 剩余欠款 */
  balance: number;
  monthlyPayment: number;
  /** 每月还款日 1-31 */
  dueDay: number;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface LiabilityInput {
  name: string;
  category: LiabilityCategory;
  creditor: string;
  balance: number;
  monthlyPayment: number;
  dueDay: number;
  note: string;
  /** 仅新增负债时生效：同时创建每月还款计划 */
  createPlan?: boolean;
}

export interface Plan {
  id: string;
  name: string;
  kind: PlanKind;
  amount: number;
  cycle: Cycle;
  /** 下次日期 YYYY-MM-DD */
  nextDate: string;
  /** 月/季/年周期用于月末钳制的锚定日；周周期为 null */
  anchorDay: number | null;
  reminderEnabled: boolean;
  reminderDays: number;
  linkedLiabilityId: string | null;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface PlanInput {
  name: string;
  kind: PlanKind;
  amount: number;
  cycle: Cycle;
  nextDate: string;
  reminderEnabled: boolean;
  reminderDays: number;
  linkedLiabilityId: string | null;
  note: string;
}

export interface FlowRecord {
  id: string;
  kind: RecordKind;
  amount: number;
  /** 发生日期 YYYY-MM-DD */
  date: string;
  /** 手动收入分类：工资 / 奖金 / 利息 / 分红 / 租金 / 兼职 / 其他；计划执行记录为空 */
  category: string;
  source: RecordSource;
  planId: string | null;
  planName: string | null;
  dueDate: string | null;
  note: string;
  createdAt: string;
}

export interface IncomeInput {
  amount: number;
  date: string;
  category: string;
  note: string;
}

export interface AppSettings {
  browserNotifyEnabled: boolean;
  defaultReminderDays: number;
  /** 导出的 .ics 日历提醒时间，HH:mm */
  reminderTime: string;
  privacyMode: boolean;
}

export interface AppData {
  version: 1;
  assets: Asset[];
  liabilities: Liability[];
  plans: Plan[];
  records: FlowRecord[];
  /** 按资产类别维护的机构字典 */
  institutions: InstitutionDictionary;
  settings: AppSettings;
}

export type ReminderLevel = 'overdue' | 'today' | 'reminding' | 'upcoming';

export interface ReminderItem {
  plan: Plan;
  daysLeft: number;
  level: ReminderLevel;
}

export type ToastTone = 'success' | 'error' | 'info';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastItem {
  id: string;
  message: string;
  tone: ToastTone;
  action?: ToastAction;
}

export type ModalState =
  | { type: 'asset'; asset?: Asset }
  | { type: 'liability'; liability?: Liability }
  | {
      type: 'plan';
      plan?: Plan;
      presetKind?: PlanKind;
      /** 从某笔负债「生成还款计划」时预填并关联 */
      presetLiabilityId?: string;
    }
  | { type: 'income'; record?: FlowRecord }
  | null;

export interface ConfirmState {
  title: string;
  description: string;
  confirmLabel?: string;
  tone?: 'danger' | 'primary';
  onConfirm: () => void;
  /** 可选的第三选择（如删除负债时保留关联还款计划为普通支出计划） */
  alternativeLabel?: string;
  onAlternative?: () => void;
}
