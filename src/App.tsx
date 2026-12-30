import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  AppData,
  AppSettings,
  AssetInput,
  AssetTypeDef,
  ConfirmState,
  FlowRecord,
  IncomeInput,
  InstitutionDictionary,
  Liability,
  LiabilityInput,
  ModalState,
  Page,
  Plan,
  PlanInput,
  ToastAction,
  ToastItem,
  ToastTone,
} from './types';
import { AppContext } from './context/AppContext';
import type { AppContextValue } from './context/AppContext';
import { loadData, saveData } from './lib/storage';
import { createEmptyData, createSampleData } from './data/sample';
import {
  formatMonthDay,
  fromDateKey,
  nextDateForDay,
  nextDueAfterPayment,
  nowIso,
  toDateKey,
} from './lib/date';
import { formatMoney } from './lib/money';
import { uid } from './lib/id';
import { downloadTextFile } from './lib/download';
import {
  clearNotifiedKeys,
  getNotifyPermission,
  getReminderItems,
  loadNotifiedKeys,
  reminderKey,
  reminderNotificationBody,
  requestNotifyPermission,
  saveNotifiedKeys,
} from './lib/reminders';
import type { NotifyPermission } from './lib/reminders';
import { buildCalendarIcs } from './lib/ics';
import { AUTO_LOCK_MS, hasFaceIdCredential, isAppLockSupported, loadAppLock } from './lib/appLock';
import type { AppLockConfig } from './lib/appLock';
import { PLAN_KINDS } from './data/categories';

import { Sidebar } from './components/Sidebar';
import { MobileNav } from './components/MobileNav';
import { Topbar } from './components/Topbar';
import { NotificationPanel } from './components/NotificationPanel';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ToastStack } from './components/ToastStack';
import { AssetFormModal } from './components/AssetFormModal';
import { LiabilityFormModal } from './components/LiabilityFormModal';
import { PlanFormModal } from './components/PlanFormModal';
import { IncomeFormModal } from './components/IncomeFormModal';
import { AppLockScreen } from './components/AppLockScreen';

import { Dashboard } from './pages/Dashboard';
import { Assets } from './pages/Assets';
import { AssetDetail } from './pages/AssetDetail';
import { Liabilities } from './pages/Liabilities';
import { Plans } from './pages/Plans';
import { Records } from './pages/Records';
import { Settings } from './pages/Settings';

const PAGES: Page[] = ['dashboard', 'assets', 'liabilities', 'plans', 'records', 'settings'];

interface RouteState {
  page: Page;
  assetId: string | null;
}

/** 解析 hash 路由：#/assets/:id 是隐藏的资产详情页，其余是主菜单页面 */
function parseRoute(): RouteState {
  const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0];
  if (raw.startsWith('assets/')) {
    const rawId = raw.slice('assets/'.length);
    let assetId = rawId;
    try {
      assetId = decodeURIComponent(rawId);
    } catch {
      assetId = rawId;
    }
    if (assetId) return { page: 'asset-detail', assetId };
  }
  return {
    page: (PAGES as string[]).includes(raw) ? (raw as Page) : 'dashboard',
    assetId: null,
  };
}

export default function App() {
  const [data, setData] = useState<AppData>(() => loadData());
  const [now, setNow] = useState<Date>(() => new Date());
  const today = toDateKey(now);
  const [initialRoute] = useState<RouteState>(() => parseRoute());
  const [page, setPage] = useState<Page>(initialRoute.page);
  const [activeAssetId, setActiveAssetId] = useState<string | null>(initialRoute.assetId);
  const [modal, setModal] = useState<ModalState>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [notifyOpen, setNotifyOpen] = useState(false);
  const [permission, setPermission] = useState<NotifyPermission>(() => getNotifyPermission());
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [lockConfig, setLockConfig] = useState<AppLockConfig | null>(() => loadAppLock());
  const [locked, setLocked] = useState<boolean>(() => loadAppLock() !== null);
  const appLockSupported = isAppLockSupported();

  const showToast = useCallback((message: string, tone: ToastTone = 'success', action?: ToastAction) => {
    const id = uid('toast');
    setToasts((prev) => [...prev.slice(-2), { id, message, tone, action }]);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  // 本地持久化
  useEffect(() => {
    saveData(data);
  }, [data]);

  // 人脸锁：切到后台超过 1 分钟，回到前台时自动重新上锁（页面重新加载时本身就会上锁）
  useEffect(() => {
    if (!lockConfig) return;
    let hiddenAt: number | null = null;
    const checkVisible = () => {
      if (document.visibilityState === 'visible' && hiddenAt !== null) {
        const elapsed = Date.now() - hiddenAt;
        hiddenAt = null;
        if (elapsed >= AUTO_LOCK_MS) setLocked(true);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') hiddenAt = Date.now();
      else checkVisible();
    };
    const onPageHide = () => {
      hiddenAt = Date.now();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', checkVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', checkVisible);
    };
  }, [lockConfig]);

  const applyAppLockConfig = useCallback((config: AppLockConfig | null) => {
    setLockConfig(config);
    setLocked(Boolean(config));
  }, []);

  const updateAppLockConfig = useCallback((config: AppLockConfig) => {
    setLockConfig(config);
  }, []);

  const lockNow = useCallback(() => {
    const current = loadAppLock();
    if (!current) return;
    setLockConfig(current);
    setLocked(true);
  }, []);

  const handleUnlocked = useCallback((config: AppLockConfig) => {
    setLockConfig(config);
    setLocked(false);
  }, []);

  // 跨天检查：每分钟刷新一次日期，回到页面时也刷新
  useEffect(() => {
    const tick = () => setNow(new Date());
    const timer = window.setInterval(tick, 60_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  // hash 路由
  useEffect(() => {
    if (!window.location.hash) {
      window.history.replaceState(null, '', '#/dashboard');
    }
    const onHash = () => {
      const next = parseRoute();
      setPage(next.page);
      setActiveAssetId(next.assetId);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    const onFocus = () => setPermission(getNotifyPermission());
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, []);

  const navigate = useCallback((next: Page) => {
    // 资产详情页是隐藏路由，只能通过 openAsset 进入
    if (next === 'asset-detail') return;
    setNotifyOpen(false);
    setPage(next);
    setActiveAssetId(null);
    if (window.location.hash !== `#/${next}`) {
      window.location.hash = `#/${next}`;
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const openAsset = useCallback((assetId: string) => {
    setNotifyOpen(false);
    setPage('asset-detail');
    setActiveAssetId(assetId);
    const hash = `#/assets/${encodeURIComponent(assetId)}`;
    if (window.location.hash !== hash) {
      window.location.hash = hash;
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const reminderItems = useMemo(() => getReminderItems(data.plans, today), [data.plans, today]);

  // 浏览器通知：页面打开期间，对刚进入提醒窗口（含已逾期）的计划通知一次
  useEffect(() => {
    if (!data.settings.browserNotifyEnabled) return;
    if (getNotifyPermission() !== 'granted') return;
    const items = getReminderItems(data.plans, today);
    if (items.length === 0) return;
    const notified = loadNotifiedKeys();
    const pending = items.filter((item) => !notified.has(reminderKey(item.plan)));
    if (pending.length === 0) return;
    try {
      if (pending.length <= 2) {
        pending.forEach((item) => {
          const meta = PLAN_KINDS[item.plan.kind];
          new Notification(`有余 · ${meta.calendarVerb}提醒`, {
            body: reminderNotificationBody(item),
            tag: reminderKey(item.plan),
            icon: '/favicon.svg',
          });
          notified.add(reminderKey(item.plan));
        });
      } else {
        const total = pending.reduce((sum, item) => sum + item.plan.amount, 0);
        const first = pending[0].plan.name;
        new Notification('有余 · 多项计划需要处理', {
          body: `${first} 等 ${pending.length} 项计划已进入提醒期，合计 ${formatMoney(total)}`,
          tag: `youyu-summary-${today}`,
          icon: '/favicon.svg',
        });
        pending.forEach((item) => notified.add(reminderKey(item.plan)));
      }
      saveNotifiedKeys(notified);
    } catch (error) {
      console.warn('[有余] 发送浏览器通知失败', error);
    }
  }, [data.plans, data.settings.browserNotifyEnabled, today]);

  const refreshPermission = useCallback(() => {
    setPermission(getNotifyPermission());
  }, []);

  const setBrowserNotify = useCallback(
    async (enabled: boolean) => {
      if (!enabled) {
        setData((prev) => ({
          ...prev,
          settings: { ...prev.settings, browserNotifyEnabled: false },
        }));
        showToast('已关闭浏览器通知', 'info');
        return;
      }
      const current = getNotifyPermission();
      if (current === 'unsupported') {
        showToast('当前浏览器不支持系统通知，可改用日历导出提醒', 'error');
        return;
      }
      let result: NotifyPermission = current;
      if (current === 'default') {
        result = await requestNotifyPermission();
      }
      setPermission(result);
      if (result === 'granted') {
        setData((prev) => ({
          ...prev,
          settings: { ...prev.settings, browserNotifyEnabled: true },
        }));
        showToast('浏览器通知已开启，页面打开时会提醒你');
      } else if (result === 'denied') {
        showToast('通知权限被拒绝，请在浏览器的网站设置中改为「允许」', 'error');
      } else {
        showToast('还没有获得通知权限，可稍后重试', 'info');
      }
    },
    [showToast],
  );

  const testBrowserNotify = useCallback(async () => {
    let result = getNotifyPermission();
    if (result === 'default') {
      result = await requestNotifyPermission();
    }
    setPermission(result);
    if (result !== 'granted') {
      showToast(
        result === 'unsupported' ? '当前浏览器不支持系统通知' : '需要允许通知权限才能发送测试通知',
        'error',
      );
      return;
    }
    try {
      new Notification('有余 · 测试提醒', {
        body: '通知工作正常。计划到期前，我们会在这里提醒你。',
        icon: '/favicon.svg',
      });
      showToast('测试通知已发送');
    } catch {
      showToast('浏览器未能发送通知，请检查系统通知设置', 'error');
    }
  }, [showToast]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setData((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  }, []);

  const togglePrivacy = useCallback(() => {
    setData((prev) => ({
      ...prev,
      settings: { ...prev.settings, privacyMode: !prev.settings.privacyMode },
    }));
  }, []);

  const updateInstitutionDict = useCallback((next: InstitutionDictionary) => {
    setData((prev) => ({ ...prev, institutions: next }));
  }, []);

  const updateAssetTypes = useCallback(
    (nextTypes: AssetTypeDef[], nextInstitutions: InstitutionDictionary) => {
      setData((prev) => ({
        ...prev,
        assetTypes: nextTypes,
        institutions: nextInstitutions,
      }));
    },
    [],
  );

  const openModal = useCallback((next: NonNullable<ModalState>) => setModal(next), []);
  const closeModal = useCallback(() => setModal(null), []);
  const requestConfirm = useCallback((next: ConfirmState) => setConfirm(next), []);
  const closeConfirm = useCallback(() => setConfirm(null), []);

  const saveAsset = useCallback(
    (input: AssetInput, id?: string) => {
      const ts = nowIso();
      setData((prev) =>
        id
          ? {
              ...prev,
              assets: prev.assets.map((asset) =>
                asset.id === id ? { ...asset, ...input, updatedAt: ts } : asset,
              ),
            }
          : {
              ...prev,
              assets: [
                ...prev.assets,
                { id: uid('asset'), ...input, createdAt: ts, updatedAt: ts },
              ],
            },
      );
      showToast(id ? '资产已更新' : '资产已添加');
    },
    [showToast],
  );

  const deleteAsset = useCallback(
    (id: string) => {
      setData((prev) => ({ ...prev, assets: prev.assets.filter((asset) => asset.id !== id) }));
      showToast('资产已删除', 'info');
    },
    [showToast],
  );

  const saveLiability = useCallback(
    (input: LiabilityInput, id?: string) => {
      const ts = nowIso();
      const fields: Omit<LiabilityInput, 'createPlan'> = {
        name: input.name,
        category: input.category,
        creditor: input.creditor,
        balance: input.balance,
        monthlyPayment: input.monthlyPayment,
        dueDay: input.dueDay,
        note: input.note,
      };
      const willCreatePlan = !id && Boolean(input.createPlan) && fields.monthlyPayment > 0;
      setData((prev) => {
        if (id) {
          return {
            ...prev,
            liabilities: prev.liabilities.map((item) =>
              item.id === id ? { ...item, ...fields, updatedAt: ts } : item,
            ),
          };
        }
        const liability: Liability = {
          id: uid('liability'),
          ...fields,
          createdAt: ts,
          updatedAt: ts,
        };
        let plans = prev.plans;
        if (willCreatePlan) {
          const nextDate = nextDateForDay(fields.dueDay, today);
          const plan: Plan = {
            id: uid('plan'),
            name: `${fields.name}还款`,
            kind: 'repayment',
            amount: fields.monthlyPayment,
            cycle: 'monthly',
            nextDate,
            anchorDay: fields.dueDay,
            reminderEnabled: true,
            reminderDays: prev.settings.defaultReminderDays,
            linkedLiabilityId: liability.id,
            note: '由负债自动生成',
            createdAt: ts,
            updatedAt: ts,
          };
          plans = [...prev.plans, plan];
        }
        return { ...prev, liabilities: [...prev.liabilities, liability], plans };
      });
      showToast(willCreatePlan ? '负债已添加，并生成每月还款计划' : id ? '负债已更新' : '负债已添加');
    },
    [showToast, today],
  );

  const deleteLiability = useCallback(
    (id: string) => {
      const ts = nowIso();
      setData((prev) => ({
        ...prev,
        liabilities: prev.liabilities.filter((item) => item.id !== id),
        plans: prev.plans.map((plan) =>
          plan.linkedLiabilityId === id
            ? { ...plan, linkedLiabilityId: null, updatedAt: ts }
            : plan,
        ),
      }));
      showToast('负债已删除，关联的周期计划已保留', 'info');
    },
    [showToast],
  );

  const savePlan = useCallback(
    (input: PlanInput, id?: string) => {
      const ts = nowIso();
      const existing = id ? data.plans.find((plan) => plan.id === id) : undefined;
      let anchorDay: number | null = null;
      if (input.cycle !== 'weekly') {
        if (
          existing &&
          existing.cycle !== 'weekly' &&
          existing.nextDate === input.nextDate &&
          existing.anchorDay
        ) {
          anchorDay = existing.anchorDay;
        } else {
          anchorDay = fromDateKey(input.nextDate).getDate();
        }
      }
      const fields = {
        ...input,
        linkedLiabilityId: input.kind === 'repayment' ? input.linkedLiabilityId : null,
        anchorDay,
      };
      setData((prev) =>
        id
          ? {
              ...prev,
              plans: prev.plans.map((plan) =>
                plan.id === id ? { ...plan, ...fields, updatedAt: ts } : plan,
              ),
            }
          : {
              ...prev,
              plans: [
                ...prev.plans,
                { id: uid('plan'), ...fields, createdAt: ts, updatedAt: ts },
              ],
            },
      );
      showToast(id ? '周期计划已更新' : '周期计划已添加');
    },
    [data.plans, showToast],
  );

  const deletePlan = useCallback(
    (id: string) => {
      setData((prev) => ({ ...prev, plans: prev.plans.filter((plan) => plan.id !== id) }));
      showToast('周期计划已删除，历史流水仍然保留', 'info');
    },
    [showToast],
  );

  const markPlanExecuted = useCallback(
    (planId: string) => {
      const plan = data.plans.find((item) => item.id === planId);
      if (!plan) return;
      const ts = nowIso();
      const oldNextDate = plan.nextDate;
      const nextDate = nextDueAfterPayment(plan.nextDate, plan.cycle, plan.anchorDay, today);
      const recordId = uid('record');
      const record: FlowRecord = {
        id: recordId,
        kind: plan.kind,
        amount: plan.amount,
        date: today,
        category: '',
        source: 'plan',
        planId: plan.id,
        planName: plan.name,
        dueDate: plan.nextDate,
        note: plan.note,
        createdAt: ts,
      };
      setData((prev) => ({
        ...prev,
        plans: prev.plans.map((item) =>
          item.id === plan.id ? { ...item, nextDate, updatedAt: ts } : item,
        ),
        records: [record, ...prev.records],
      }));
      const meta = PLAN_KINDS[plan.kind];
      showToast(
        `${meta.doneToast}「${plan.name}」，下次 ${formatMonthDay(nextDate)}`,
        'success',
        {
          label: '撤销',
          onClick: () => {
            setData((prev) => ({
              ...prev,
              plans: prev.plans.map((item) =>
                item.id === plan.id && item.nextDate === nextDate
                  ? { ...item, nextDate: oldNextDate, updatedAt: nowIso() }
                  : item,
              ),
              records: prev.records.filter((item) => item.id !== recordId),
            }));
            showToast('已撤销本次执行', 'info');
          },
        },
      );
    },
    [data.plans, showToast, today],
  );

  const saveIncome = useCallback(
    (input: IncomeInput, id?: string) => {
      const ts = nowIso();
      setData((prev) => {
        if (id) {
          return {
            ...prev,
            records: prev.records.map((record) =>
              record.id === id && record.source === 'manual'
                ? { ...record, kind: 'income', ...input }
                : record,
            ),
          };
        }
        const record: FlowRecord = {
          id: uid('record'),
          kind: 'income',
          amount: input.amount,
          date: input.date,
          category: input.category,
          source: 'manual',
          planId: null,
          planName: null,
          dueDate: null,
          note: input.note,
          createdAt: ts,
        };
        return { ...prev, records: [record, ...prev.records] };
      });
      showToast(id ? '收入记录已更新' : '收入已记录');
    },
    [showToast],
  );

  const deleteRecord = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        records: prev.records.filter(
          (record) => !(record.id === id && record.source === 'manual'),
        ),
      }));
      showToast('收入记录已删除', 'info');
    },
    [showToast],
  );

  const exportBackup = useCallback(() => {
    const filename = `有余-数据备份-${today}.json`;
    downloadTextFile(filename, JSON.stringify(data, null, 2), 'application/json;charset=utf-8');
    showToast('备份文件已导出');
  }, [data, showToast, today]);

  const applyImportedData = useCallback(
    (imported: AppData) => {
      setData(imported);
      clearNotifiedKeys();
      setPermission(getNotifyPermission());
      showToast('备份已导入，数据已恢复');
    },
    [showToast],
  );

  const exportCalendar = useCallback(() => {
    if (data.plans.length === 0) {
      showToast('还没有周期计划可以导出', 'info');
      return;
    }
    const ics = buildCalendarIcs(data.plans, data.settings);
    downloadTextFile(`有余-财务计划-${today}.ics`, ics, 'text/calendar;charset=utf-8');
    showToast('日历文件已导出，导入系统日历即可按时提醒');
  }, [data.plans, data.settings, showToast, today]);

  const resetToSample = useCallback(() => {
    setData(createSampleData());
    clearNotifiedKeys();
    showToast('已恢复示例数据');
  }, [showToast]);

  const clearAllData = useCallback(() => {
    setData(createEmptyData());
    clearNotifiedKeys();
    showToast('已清空所有数据', 'info');
  }, [showToast]);

  const openNotifications = useCallback(() => {
    setPermission(getNotifyPermission());
    setNotifyOpen(true);
  }, []);

  const contextValue = useMemo<AppContextValue>(
    () => ({
      data,
      today,
      page,
      navigate,
      activeAssetId,
      openAsset,
      reminderItems,
      permission,
      refreshPermission,
      openNotifications,
      modal,
      openModal,
      closeModal,
      confirm,
      requestConfirm,
      closeConfirm,
      saveAsset,
      deleteAsset,
      saveLiability,
      deleteLiability,
      savePlan,
      deletePlan,
      markPlanExecuted,
      saveIncome,
      deleteRecord,
      updateSettings,
      togglePrivacy,
      updateInstitutionDict,
      updateAssetTypes,
      appLockEnabled: Boolean(lockConfig),
      appLockFaceIdEnabled: Boolean(lockConfig && hasFaceIdCredential(lockConfig)),
      appLockSupported,
      applyAppLockConfig,
      updateAppLockConfig,
      lockNow,
      setBrowserNotify,
      testBrowserNotify,
      exportBackup,
      applyImportedData,
      exportCalendar,
      resetToSample,
      clearAllData,
      toasts,
      showToast,
      dismissToast,
    }),
    [
      data,
      today,
      page,
      navigate,
      activeAssetId,
      openAsset,
      reminderItems,
      permission,
      refreshPermission,
      openNotifications,
      modal,
      openModal,
      closeModal,
      confirm,
      requestConfirm,
      closeConfirm,
      saveAsset,
      deleteAsset,
      saveLiability,
      deleteLiability,
      savePlan,
      deletePlan,
      markPlanExecuted,
      saveIncome,
      deleteRecord,
      updateSettings,
      togglePrivacy,
      updateInstitutionDict,
      updateAssetTypes,
      lockConfig,
      appLockSupported,
      applyAppLockConfig,
      updateAppLockConfig,
      lockNow,
      setBrowserNotify,
      testBrowserNotify,
      exportBackup,
      applyImportedData,
      exportCalendar,
      resetToSample,
      clearAllData,
      toasts,
      showToast,
      dismissToast,
    ],
  );

  const renderPage = () => {
    switch (page) {
      case 'dashboard':
        return <Dashboard />;
      case 'assets':
        return <Assets />;
      case 'asset-detail':
        return <AssetDetail assetId={activeAssetId} />;
      case 'liabilities':
        return <Liabilities />;
      case 'plans':
        return <Plans />;
      case 'records':
        return <Records />;
      case 'settings':
        return <Settings />;
    }
  };

  const renderModal = () => {
    if (!modal) return null;
    switch (modal.type) {
      case 'asset':
        return (
          <AssetFormModal
            key={`asset-${modal.asset?.id ?? 'new'}`}
            asset={modal.asset}
            onClose={closeModal}
          />
        );
      case 'liability':
        return (
          <LiabilityFormModal
            key={`liability-${modal.liability?.id ?? 'new'}`}
            liability={modal.liability}
            onClose={closeModal}
          />
        );
      case 'plan':
        return (
          <PlanFormModal
            key={`plan-${modal.plan?.id ?? 'new'}-${modal.presetKind ?? ''}-${modal.presetLiabilityId ?? ''}`}
            plan={modal.plan}
            presetKind={modal.presetKind}
            presetLiabilityId={modal.presetLiabilityId}
            onClose={closeModal}
          />
        );
      case 'income':
        return (
          <IncomeFormModal
            key={`income-${modal.record?.id ?? 'new'}`}
            record={modal.record}
            onClose={closeModal}
          />
        );
    }
  };

  // 锁屏时只渲染应用锁界面，不渲染主界面与任何金额数据
  if (locked && lockConfig) {
    return <AppLockScreen config={lockConfig} onUnlocked={handleUnlocked} />;
  }

  return (
    <AppContext.Provider value={contextValue}>
      <div className="app-shell">
        <Sidebar />
        <div className="main">
          {page === 'asset-detail' ? null : <Topbar />}
          <main
            className={page === 'asset-detail' ? 'page-content page-content-detail' : 'page-content'}
            key={page === 'asset-detail' ? `asset-${activeAssetId ?? 'missing'}` : page}
          >
            {renderPage()}
          </main>
          <MobileNav />
        </div>
      </div>
      <NotificationPanel open={notifyOpen} onClose={() => setNotifyOpen(false)} />
      {renderModal()}
      <ConfirmDialog />
      <ToastStack />
    </AppContext.Provider>
  );
}
