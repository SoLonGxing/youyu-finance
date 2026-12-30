import { useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import {
  BellRing,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  Download,
  Eye,
  EyeOff,
  HardDrive,
  Info,
  Layers,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  ScanFace,
  Send,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AssetCategory, AssetTypeDef, BuiltinAssetCategory } from '../types';
import { useApp } from '../context/AppContext';
import {
  INSTITUTION_SUGGESTIONS,
  createDefaultInstitutions,
  getAssetTypeLabel,
  REMINDER_DEFAULT_OPTIONS,
} from '../data/categories';
import { normalizeTime } from '../lib/date';
import { uid } from '../lib/id';
import { planMonthly, sumBy } from '../lib/money';
import { parseBackupText } from '../lib/storage';
import { Amount, IconTile, Switch } from '../components/ui';
import { AppLockModal } from '../components/AppLockModal';
import type { AppLockModalMode } from '../components/AppLockModal';
import { isFaceIdEnvironment, loadAppLock, removeFaceIdCredential } from '../lib/appLock';

const MAX_BACKUP_SIZE = 2 * 1024 * 1024;

export function Settings() {
  const {
    data,
    permission,
    updateSettings,
    togglePrivacy,
    updateInstitutionDict,
    updateAssetTypes,
    appLockEnabled,
    appLockFaceIdEnabled,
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
    requestConfirm,
    showToast,
  } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);
  const [appLockModal, setAppLockModal] = useState<AppLockModalMode | null>(null);
  const [dictCategory, setDictCategory] = useState<AssetCategory>('bank');
  const [newInstitution, setNewInstitution] = useState('');
  const [editingInstitution, setEditingInstitution] = useState<string | null>(null);
  const [editingInstitutionValue, setEditingInstitutionValue] = useState('');
  const [newAssetTypeName, setNewAssetTypeName] = useState('');
  const [newAssetTypeTemplate, setNewAssetTypeTemplate] = useState<BuiltinAssetCategory>('cash');
  const [editingAssetType, setEditingAssetType] = useState<AssetCategory | null>(null);
  const [editingAssetTypeValue, setEditingAssetTypeValue] = useState('');

  const settings = data.settings;
  const activeDictCategory = data.assetTypes.some((type) => type.id === dictCategory)
    ? dictCategory
    : (data.assetTypes[0]?.id ?? 'bank');
  const dictCategoryLabel = getAssetTypeLabel(data.assetTypes, activeDictCategory);
  const institutionList = data.institutions[activeDictCategory] ?? [];
  const assetTypeTemplates = data.assetTypes.filter((type) => type.builtin);
  const faceIdEnvironment = isFaceIdEnvironment();
  const notifyOn = settings.browserNotifyEnabled && permission === 'granted';
  const reminderTime = normalizeTime(settings.reminderTime);

  const dayOptions = Array.from(
    new Set([...REMINDER_DEFAULT_OPTIONS, settings.defaultReminderDays]),
  ).sort((a, b) => a - b);

  const monthlyOutflow = sumBy(
    data.plans.filter((plan) => plan.kind !== 'income'),
    planMonthly,
  );

  const notifyDescription = (() => {
    if (permission === 'unsupported') {
      return '当前浏览器不支持系统通知。可以改用日历导出，在手机系统日历里获得提醒。';
    }
    if (permission === 'denied') {
      return '通知权限已被拒绝。请先在浏览器的网站设置中允许通知，再回来开启。';
    }
    if (notifyOn) {
      return '已开启：页面打开时，进入提醒期的计划会推送到系统通知，同一期只提醒一次。';
    }
    return '开启后，页面打开时会通过系统通知提醒即将到期或已逾期的计划；页面关闭后不会推送。';
  })();

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > MAX_BACKUP_SIZE) {
      showToast('备份文件过大（超过 2 MB），无法导入', 'error');
      return;
    }
    setImporting(true);
    try {
      const text = await file.text();
      const imported = parseBackupText(text);
      requestConfirm({
        title: '导入备份并覆盖当前数据？',
        description: `文件「${file.name}」包含 ${imported.assets.length} 笔资产、${imported.liabilities.length} 笔负债、${imported.plans.length} 项周期计划和 ${imported.records.length} 条流水。导入后会替换当前设备上的全部数据，建议先导出当前备份。`,
        confirmLabel: '导入并覆盖',
        tone: 'primary',
        onConfirm: () => applyImportedData(imported),
      });
    } catch (error) {
      showToast(error instanceof Error ? error.message : '导入失败：文件无法解析', 'error');
    } finally {
      setImporting(false);
    }
  };

  const handleResetSample = () => {
    requestConfirm({
      title: '恢复示例数据？',
      description: '当前设备上的全部资产、负债、计划、流水与设置都会被示例数据替换。如果这些数据对你有用，请先导出备份。',
      confirmLabel: '恢复示例数据',
      tone: 'danger',
      onConfirm: resetToSample,
    });
  };

  const handleClearAll = () => {
    requestConfirm({
      title: '清空所有数据？',
      description: '所有资产、负债、周期计划、流水都会被删除，且无法恢复。此操作不会自动导出备份，建议先导出当前备份。',
      confirmLabel: '清空全部数据',
      tone: 'danger',
      onConfirm: clearAllData,
    });
  };

  const handleExportCalendar = () => {
    exportCalendar();
  };

  const handleSelectDictCategory = (next: AssetCategory) => {
    setDictCategory(next);
    setNewInstitution('');
    setEditingInstitution(null);
    setEditingInstitutionValue('');
  };

  const handleAddInstitution = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = newInstitution.trim();
    if (!value) {
      showToast('请输入机构名称', 'info');
      return;
    }
    if (institutionList.includes(value)) {
      showToast('这个机构已经在当前类型的字典里了', 'info');
      return;
    }
    updateInstitutionDict({
      ...data.institutions,
      [activeDictCategory]: [...institutionList, value],
    });
    setNewInstitution('');
    showToast('已添加到机构字典');
  };

  const handleStartEditInstitution = (name: string) => {
    setEditingInstitution(name);
    setEditingInstitutionValue(name);
  };

  const handleCancelEditInstitution = () => {
    setEditingInstitution(null);
    setEditingInstitutionValue('');
  };

  const handleRenameInstitution = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingInstitution) return;
    const value = editingInstitutionValue.trim();
    if (!value) {
      showToast('请输入机构名称', 'info');
      return;
    }
    if (value !== editingInstitution && institutionList.includes(value)) {
      showToast('这个机构已经在当前类型的字典里了', 'info');
      return;
    }
    updateInstitutionDict({
      ...data.institutions,
      [activeDictCategory]: institutionList.map((item) =>
        item === editingInstitution ? value : item,
      ),
    });
    setEditingInstitution(null);
    setEditingInstitutionValue('');
    showToast('机构名称已更新');
  };

  const handleDeleteInstitution = (name: string) => {
    updateInstitutionDict({
      ...data.institutions,
      [activeDictCategory]: institutionList.filter((item) => item !== name),
    });
    if (editingInstitution === name) {
      setEditingInstitution(null);
      setEditingInstitutionValue('');
    }
    showToast('已从机构字典移除，已记录资产不受影响', 'info');
  };

  const handleResetInstitutionDict = () => {
    requestConfirm({
      title: '恢复默认机构字典？',
      description: '所有资产类型下自定义的机构都会被默认机构列表替换；已记录的资产名称和机构不会改变。',
      confirmLabel: '恢复默认',
      tone: 'danger',
      onConfirm: () => {
        updateInstitutionDict(createDefaultInstitutions(data.assetTypes));
        setNewInstitution('');
        setEditingInstitution(null);
        setEditingInstitutionValue('');
        showToast('已恢复默认机构字典');
      },
    });
  };

  const handleAddAssetType = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = newAssetTypeName.trim();
    if (!value) {
      showToast('请输入资产类型名称', 'info');
      return;
    }
    if (data.assetTypes.some((type) => type.label === value)) {
      showToast('已经有同名的资产类型了', 'info');
      return;
    }
    const template: BuiltinAssetCategory = data.assetTypes.some(
      (type) => type.builtin && type.id === newAssetTypeTemplate,
    )
      ? newAssetTypeTemplate
      : 'other';
    const newType: AssetTypeDef = {
      id: uid('custom'),
      label: value,
      template,
      builtin: false,
    };
    updateAssetTypes([...data.assetTypes, newType], {
      ...data.institutions,
      [newType.id]: [...(INSTITUTION_SUGGESTIONS[template] ?? [])],
    });
    setNewAssetTypeName('');
    showToast('已添加资产类型');
  };

  const handleStartEditAssetType = (type: AssetTypeDef) => {
    setEditingAssetType(type.id);
    setEditingAssetTypeValue(type.label);
  };

  const handleCancelEditAssetType = () => {
    setEditingAssetType(null);
    setEditingAssetTypeValue('');
  };

  const handleRenameAssetType = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingAssetType) return;
    const value = editingAssetTypeValue.trim();
    if (!value) {
      showToast('请输入资产类型名称', 'info');
      return;
    }
    const currentLabel = data.assetTypes.find((type) => type.id === editingAssetType)?.label;
    if (value !== currentLabel && data.assetTypes.some((type) => type.label === value)) {
      showToast('已经有同名的资产类型了', 'info');
      return;
    }
    updateAssetTypes(
      data.assetTypes.map((type) =>
        type.id === editingAssetType ? { ...type, label: value } : type,
      ),
      data.institutions,
    );
    setEditingAssetType(null);
    setEditingAssetTypeValue('');
    showToast('资产类型名称已更新');
  };

  const handleDeleteAssetType = (type: AssetTypeDef) => {
    if (type.builtin) {
      showToast('内置资产类型不能删除，可以重命名', 'info');
      return;
    }
    const usedCount = data.assets.filter((asset) => asset.category === type.id).length;
    if (usedCount > 0) {
      showToast(`还有 ${usedCount} 笔资产使用「${type.label}」，请先调整这些资产的类型`, 'info');
      return;
    }
    const nextInstitutions = { ...data.institutions };
    delete nextInstitutions[type.id];
    updateAssetTypes(
      data.assetTypes.filter((item) => item.id !== type.id),
      nextInstitutions,
    );
    if (dictCategory === type.id) handleSelectDictCategory('bank');
    if (editingAssetType === type.id) {
      setEditingAssetType(null);
      setEditingAssetTypeValue('');
    }
    showToast('已删除资产类型', 'info');
  };

  return (
    <div className="page-stack settings-page">
      <section className="settings-banner" aria-label="数据概览">
        <span className="settings-banner-icon" aria-hidden="true">
          <Lock size={22} />
        </span>
        <div className="settings-banner-text">
          <strong>本地优先，数据只属于你</strong>
          <p>不需要注册账号，所有内容只保存在这个浏览器的本地存储里。换设备或清理浏览器前，记得导出备份。</p>
        </div>
        <div className="settings-banner-stats">
          <div>
            <strong>{data.assets.length}</strong>
            <span>笔资产</span>
          </div>
          <div>
            <strong>{data.liabilities.length}</strong>
            <span>笔负债</span>
          </div>
          <div>
            <strong>{data.plans.length}</strong>
            <span>项计划</span>
          </div>
          <div>
            <strong>{data.records.length}</strong>
            <span>条流水</span>
          </div>
        </div>
      </section>

      <div className="settings-grid">
        <div className="settings-col">
          <section className="card settings-card">
            <div className="settings-card-head">
              <IconTile icon={BellRing} color="#B88327" soft="#FAF1DF" />
              <div>
                <h2>到期提醒</h2>
              </div>
            </div>

            <div className="settings-card-body">
              <div className="setting-row">
                <div className="setting-row-main">
                  <strong>浏览器通知</strong>
                  <p>{notifyDescription}</p>
                </div>
                <div className="setting-row-side">
                  <Switch
                    checked={notifyOn}
                    onChange={(next) => {
                      void setBrowserNotify(next);
                    }}
                    label="浏览器通知"
                  />
                </div>
              </div>

              <div className="setting-row">
                <div className="setting-row-main">
                  <strong>测试通知</strong>
                  <p>发送一条测试通知，确认浏览器与系统通知是否正常工作。</p>
                </div>
                <div className="setting-row-side">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      void testBrowserNotify();
                    }}
                  >
                    <Send size={14} />
                    发送测试
                  </button>
                </div>
              </div>

              <div className="setting-block">
                <div className="setting-row-main">
                  <strong>新建计划的默认提醒</strong>
                  <p>新增周期计划时默认提前多少天提醒；每项计划仍可单独调整。</p>
                </div>
                <div className="chip-wrap setting-chips">
                  {dayOptions.map((days) => (
                    <button
                      key={days}
                      type="button"
                      className={`chip chip-sm ${settings.defaultReminderDays === days ? 'active' : ''}`}
                      onClick={() => updateSettings({ defaultReminderDays: days })}
                      aria-pressed={settings.defaultReminderDays === days}
                    >
                      {settings.defaultReminderDays === days ? (
                        <Check size={12} strokeWidth={2.8} />
                      ) : null}
                      {days === 0 ? '当天' : `提前 ${days} 天`}
                    </button>
                  ))}
                </div>
                <p className="field-hint">只影响之后新建的计划，已有计划保留自己的提醒设置。</p>
              </div>

              <div className="setting-row">
                <div className="setting-row-main">
                  <strong>日历提醒时间</strong>
                  <p>导出的 .ics 事件在这个时间开始，并按各计划的提前天数附带提醒。</p>
                </div>
                <div className="setting-row-side">
                  <div className="input-affix time-affix">
                    <input
                      type="time"
                      className="input time-input"
                      value={reminderTime}
                      onChange={(event) => {
                        if (event.target.value) {
                          updateSettings({ reminderTime: normalizeTime(event.target.value) });
                        }
                      }}
                      aria-label="日历提醒时间"
                    />
                  </div>
                </div>
              </div>

              <div className="notice-box">
                <Info size={16} />
                <span>
                  网页版的通知只在页面打开时生效。想在 iPhone 上按时收到提醒，推荐导出日历文件（.ics），再用系统「文件」或「邮件」打开并添加到日历。网页版无法直接写入系统「提醒事项」。
                </span>
              </div>

              <div className="calendar-cta">
                <button type="button" className="btn btn-primary" onClick={handleExportCalendar}>
                  <CalendarDays size={16} />
                  导出日历提醒（.ics）
                </button>
                <span className="calendar-cta-hint">
                  共 {data.plans.length} 项周期计划
                  {data.plans.some((plan) => !plan.reminderEnabled)
                    ? `，其中 ${data.plans.filter((plan) => !plan.reminderEnabled).length} 项未开启提醒`
                    : '，全部已附带提醒'}
                </span>
              </div>
            </div>
          </section>

          <section className="card settings-card mobile-tip-card">
            <div className="settings-card-head">
              <IconTile icon={Smartphone} color="#3F6FA8" soft="#EAF1F9" />
              <div>
                <h2>在 iPhone 上使用</h2>
              </div>
            </div>
            <div className="settings-card-body">
              <ul className="about-list">
                <li>
                  <span className="about-check">
                    <Check size={13} strokeWidth={3} />
                  </span>
                  <span>把构建好的 dist/ 部署到 HTTPS 站点（静态托管或自己 NAS 的 HTTPS 目录）后，在 iPhone Safari 打开一次并点分享 →「添加到主屏幕」，之后可全屏打开、断网也能使用缓存。</span>
                </li>
                <li>
                  <span className="about-check">
                    <Check size={13} strokeWidth={3} />
                  </span>
                  <span>离线缓存与主屏幕独立运行只在 HTTPS（或 localhost）下生效；普通 http://192.168.x.x 局域网地址只能在线试用，系统通知也可能不可用。</span>
                </li>
                <li>
                  <span className="about-check">
                    <Check size={13} strokeWidth={3} />
                  </span>
                  <span>导出 .ics 后添加到 iPhone 日历，即可获得系统级到期提醒；重新导入不会自动覆盖旧事件，修改计划后建议删除旧日历再导入。</span>
                </li>
                <li>
                  <span className="about-check">
                    <Check size={13} strokeWidth={3} />
                  </span>
                  <span>数据只保存在当前浏览器；更换网址 / 端口、清理网站数据都会让本地数据和离线缓存丢失，请定期导出 JSON 备份。</span>
                </li>
              </ul>
            </div>
          </section>
        </div>

        <div className="settings-col">
          <section className="card settings-card" id="app-lock-card">
            <div className="settings-card-head">
              <IconTile icon={ScanFace} color="#1F6B54" soft="#E6F0EB" />
              <div>
                <h2>应用锁</h2>
              </div>
              <div className="settings-card-side">
                <Switch
                  checked={appLockEnabled}
                  onChange={(next) => {
                    setAppLockModal(next ? 'password-setup' : 'disable');
                  }}
                  label="应用锁"
                />
              </div>
            </div>
            <div className="settings-card-body">
              <p className="field-hint">
                {appLockEnabled
                  ? '已开启：每次重新打开或刷新应用都需要解锁；未开启 Face ID 或识别失败时使用密码；切到后台超过 1 分钟回来也会重新上锁。'
                  : '开启后每次打开应用需要输入 4–6 位数字密码；密码是必须的解锁方式，iPhone / iPad 还可以再开启 Face ID 快捷解锁。'}
              </p>
              <p className="field-hint app-lock-migration-hint">
                应用锁是本机设置，不写入 JSON 备份：换手机后导入备份，数据照常使用，新手机可按需重新开启。
              </p>

              <div className="app-lock-subrow">
                <div className="setting-row-main">
                  <strong>Face ID 解锁（可选）</strong>
                  <p>
                    {!faceIdEnvironment
                      ? '仅在 iPhone / iPad 上可用；当前是电脑环境，不会调用 Face ID。'
                      : !appLockSupported
                        ? '当前环境不支持 Face ID（需要 HTTPS 与较新的 iOS / Safari）。'
                        : !appLockEnabled
                          ? '请先开启应用锁密码，再开启 Face ID 解锁。'
                          : appLockFaceIdEnabled
                            ? '已开启：打开应用优先使用 Face ID；识别失败或取消时会自动提示用密码解锁。'
                            : '开启后优先使用 Face ID；未开启或识别失败时用密码解锁。'}
                  </p>
                </div>
                <div className="setting-row-side">
                  <Switch
                    checked={appLockEnabled && appLockFaceIdEnabled}
                    disabled={!faceIdEnvironment || !appLockSupported || !appLockEnabled}
                    onChange={(next) => {
                      if (next) {
                        if (!appLockEnabled) {
                          showToast('请先开启应用锁密码', 'info');
                          return;
                        }
                        setAppLockModal('faceid-setup');
                      } else {
                        const current = loadAppLock();
                        if (!current) return;
                        const nextConfig = removeFaceIdCredential(current);
                        updateAppLockConfig(nextConfig);
                        showToast('已关闭 Face ID 解锁，继续使用密码解锁', 'info');
                      }
                    }}
                    label="Face ID 解锁"
                  />
                </div>
              </div>

              {appLockEnabled ? (
                <div className="app-lock-actions">
                  <button type="button" className="btn btn-secondary btn-sm" onClick={lockNow}>
                    <Lock size={14} />
                    立即锁定
                  </button>
                  <span className="app-lock-hint">主屏幕 App 与 Safari 的锁设置各自独立</span>
                </div>
              ) : null}
            </div>
          </section>

          <section className="card settings-card">
            <div className="settings-card-head">
              <IconTile
                icon={settings.privacyMode ? EyeOff : Eye}
                color="#7658A8"
                soft="#F0EBF8"
              />
              <div>
                <h2>隐私模式</h2>
              </div>
              <div className="settings-card-side">
                <Switch checked={settings.privacyMode} onChange={togglePrivacy} label="隐私模式" />
              </div>
            </div>
            <div className="settings-card-body">
              <div className="privacy-preview">
                <div>
                  <span>总览金额预览</span>
                  <strong>
                    <Amount value={128650.5} />
                  </strong>
                </div>
                <span className={`privacy-state ${settings.privacyMode ? 'is-on' : ''}`}>
                  {settings.privacyMode ? '已隐藏' : '显示中'}
                </span>
              </div>
              <p className="field-hint">
                开启后，资产、负债、计划、流水与提示中的金额都会显示为 ¥••••••；也可以在总览页右上角的眼睛按钮快速切换。
              </p>
            </div>
          </section>

          <section className="card settings-card">
            <div className="settings-card-head">
              <IconTile icon={HardDrive} color="#1F6B54" soft="#E6F0EB" />
              <div>
                <h2>数据备份</h2>
              </div>
            </div>
            <div className="settings-card-body">
              <div className="data-grid">
                <div className="data-pill">
                  <span>资产合计</span>
                  <strong>
                    <Amount
                      value={sumBy(data.assets, (asset) => asset.balance)}
                      decimals={0}
                    />
                  </strong>
                </div>
                <div className="data-pill">
                  <span>负债合计</span>
                  <strong>
                    <Amount
                      value={sumBy(data.liabilities, (item) => item.balance)}
                      decimals={0}
                    />
                  </strong>
                </div>
                <div className="data-pill">
                  <span>月均固定支出</span>
                  <strong>
                    <Amount value={monthlyOutflow} decimals={0} />
                  </strong>
                </div>
                <div className="data-pill">
                  <span>流水记录</span>
                  <strong>{data.records.length} 条</strong>
                </div>
              </div>

              <div className="backup-grid">
                <button type="button" className="btn btn-primary" onClick={exportBackup}>
                  <Download size={16} />
                  导出备份
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={importing}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={16} />
                  {importing ? '正在读取…' : '导入备份'}
                </button>
                <button type="button" className="btn btn-secondary" onClick={handleResetSample}>
                  <RotateCcw size={16} />
                  恢复示例数据
                </button>
                <button type="button" className="btn btn-danger-ghost" onClick={handleClearAll}>
                  <Trash2 size={16} />
                  清空所有数据
                </button>
              </div>
              <p className="field-hint">
                备份文件包含全部资产、负债、周期计划、流水与设置；导入备份会覆盖当前数据。浏览器本地存储被清理后无法找回，建议定期导出到「文件」或网盘。
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="sr-only"
                onChange={(event) => {
                  void handleImportFile(event);
                }}
                aria-label="选择 JSON 备份文件"
              />
            </div>
          </section>

          <section className="card settings-card" id="asset-type-card">
            <div className="settings-card-head">
              <IconTile icon={Layers} color="#3F6FA8" soft="#EAF1F9" />
              <div>
                <h2>资产类型</h2>
              </div>
            </div>
            <div className="settings-card-body">
              <div className="institution-dict-list" aria-label="资产类型列表">
                {data.assetTypes.map((type) => (
                  <div className="institution-dict-row" key={type.id}>
                    {editingAssetType === type.id ? (
                      <form className="institution-dict-edit" onSubmit={handleRenameAssetType}>
                        <input
                          className="input"
                          value={editingAssetTypeValue}
                          onChange={(event) => setEditingAssetTypeValue(event.target.value)}
                          maxLength={20}
                          autoFocus
                          aria-label={`重命名 ${type.label}`}
                        />
                        <button type="submit" className="btn btn-primary btn-sm">
                          保存
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={handleCancelEditAssetType}
                        >
                          取消
                        </button>
                      </form>
                    ) : (
                      <>
                        <span className="institution-dict-name">
                          {type.label}
                          {!type.builtin ? (
                            <span className="asset-type-template">
                              模板：{getAssetTypeLabel(data.assetTypes, type.template)}
                            </span>
                          ) : null}
                        </span>
                        <div className="institution-dict-actions">
                          <button
                            type="button"
                            className="icon-btn icon-btn-sm"
                            aria-label={`重命名 ${type.label}`}
                            onClick={() => handleStartEditAssetType(type)}
                          >
                            <Pencil size={14} />
                          </button>
                          {!type.builtin ? (
                            <button
                              type="button"
                              className="icon-btn icon-btn-sm danger"
                              aria-label={`删除 ${type.label}`}
                              onClick={() => handleDeleteAssetType(type)}
                            >
                              <X size={14} />
                            </button>
                          ) : null}
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>

              <form className="institution-dict-add asset-type-add" onSubmit={handleAddAssetType}>
                <input
                  className="input"
                  value={newAssetTypeName}
                  onChange={(event) => setNewAssetTypeName(event.target.value)}
                  placeholder="新资产类型名称"
                  maxLength={20}
                  aria-label="新资产类型名称"
                />
                <div className="select-wrap">
                  <select
                    className="select"
                    value={newAssetTypeTemplate}
                    onChange={(event) =>
                      setNewAssetTypeTemplate(event.target.value as BuiltinAssetCategory)
                    }
                    aria-label="模板类型"
                  >
                    {assetTypeTemplates.map((type) => (
                      <option key={type.id} value={type.id}>
                        模板：{type.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={15} className="select-chevron" />
                </div>
                <button type="submit" className="btn btn-secondary btn-sm">
                  <Plus size={14} />
                  添加
                </button>
              </form>
              <p className="field-hint">
                内置类型可重命名但不能删除；自定义类型沿用模板的字段、默认属性和机构建议，有资产使用时不能删除。
              </p>
            </div>
          </section>

          <section className="card settings-card" id="institution-dict-card">
            <div className="settings-card-head">
              <IconTile icon={Building2} color="#B88327" soft="#FAF1DF" />
              <div>
                <h2>机构字典</h2>
              </div>
            </div>
            <div className="settings-card-body">
              <div className="field">
                <label className="field-label" htmlFor="institution-dict-category">
                  资产类型
                </label>
                <div className="select-wrap">
                  <select
                    id="institution-dict-category"
                    className="select"
                    value={activeDictCategory}
                    onChange={(event) =>
                      handleSelectDictCategory(event.target.value as AssetCategory)
                    }
                  >
                    {data.assetTypes.map((type) => (
                      <option key={type.id} value={type.id}>
                        {type.label}（{data.institutions[type.id]?.length ?? 0}）
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={15} className="select-chevron" />
                </div>
              </div>

              <div
                className="institution-dict-list"
                aria-label={`${dictCategoryLabel}机构列表`}
              >
                {institutionList.length === 0 ? (
                  <p className="field-hint">这个资产类型还没有常用机构，在下方添加。</p>
                ) : (
                  institutionList.map((item) => (
                    <div className="institution-dict-row" key={item}>
                      {editingInstitution === item ? (
                        <form className="institution-dict-edit" onSubmit={handleRenameInstitution}>
                          <input
                            className="input"
                            value={editingInstitutionValue}
                            onChange={(event) => setEditingInstitutionValue(event.target.value)}
                            maxLength={30}
                            autoFocus
                            aria-label={`重命名 ${item}`}
                          />
                          <button type="submit" className="btn btn-primary btn-sm">
                            保存
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={handleCancelEditInstitution}
                          >
                            取消
                          </button>
                        </form>
                      ) : (
                        <>
                          <span className="institution-dict-name">{item}</span>
                          <div className="institution-dict-actions">
                            <button
                              type="button"
                              className="icon-btn icon-btn-sm"
                              aria-label={`重命名 ${item}`}
                              onClick={() => handleStartEditInstitution(item)}
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn icon-btn-sm danger"
                              aria-label={`删除 ${item}`}
                              onClick={() => handleDeleteInstitution(item)}
                            >
                              <X size={14} />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  ))
                )}
              </div>

              <form className="institution-dict-add" onSubmit={handleAddInstitution}>
                <input
                  className="input"
                  value={newInstitution}
                  onChange={(event) => setNewInstitution(event.target.value)}
                  placeholder="输入机构名称，例如：招商银行"
                  maxLength={30}
                  aria-label="新机构名称"
                />
                <button type="submit" className="btn btn-secondary btn-sm">
                  <Plus size={14} />
                  添加
                </button>
              </form>
              <p className="field-hint">
                这里维护的机构会出现在对应资产类型的「所属机构」建议里；修改字典不会改动已记录资产里的机构名称。
              </p>
              <button
                type="button"
                className="link-btn institution-dict-reset"
                onClick={handleResetInstitutionDict}
              >
                <RotateCcw size={14} />
                恢复默认机构字典
              </button>
            </div>
          </section>

          <section className="card settings-card">
            <div className="settings-card-head">
              <IconTile icon={ShieldCheck} color="#3F7C78" soft="#E8F3F1" />
              <div>
                <h2>关于有余</h2>
              </div>
            </div>
            <div className="settings-card-body">
              <ul className="about-list">
                <li>
                  <span className="about-check">
                    <Check size={13} strokeWidth={3} />
                  </span>
                  <span>
                    <strong>净资产 = 总资产 − 总负债。</strong>资产按账户余额手动更新，负债按剩余欠款手动更新。
                  </span>
                </li>
                <li>
                  <span className="about-check">
                    <Check size={13} strokeWidth={3} />
                  </span>
                  <span>标记计划执行只会生成一条流水并把下次日期顺延，不会自动增减资产或负债余额。</span>
                </li>
                <li>
                  <span className="about-check">
                    <Check size={13} strokeWidth={3} />
                  </span>
                  <span>当前版本不包含预算、图表、小组件、OCR、多币种、自动摊销利息与自动余额联动。</span>
                </li>
                <li>
                  <span className="about-check">
                    <Check size={13} strokeWidth={3} />
                  </span>
                  <span>提醒中心与浏览器通知依赖页面打开；系统级提醒请使用导出的 .ics 日历文件。</span>
                </li>
                <li>
                  <span className="about-check">
                    <Check size={13} strokeWidth={3} />
                  </span>
                  <span>部署到 HTTPS 后联网打开一次，即可「添加到主屏幕」并离线使用；网页版更新后，下次联网打开时会自动获取新版本。</span>
                </li>
              </ul>
              <p className="settings-version">有余 · 本地优先的个人理财小助手 · 网页版 v1.2</p>
            </div>
          </section>
        </div>
      </div>

      {appLockModal ? (
        <AppLockModal
          mode={appLockModal}
          onClose={() => setAppLockModal(null)}
          onEnabled={(config) => {
            applyAppLockConfig(config);
            setAppLockModal(null);
          }}
          onFaceIdEnabled={(config) => {
            updateAppLockConfig(config);
            setAppLockModal(null);
            showToast('Face ID 解锁已开启', 'success');
          }}
          onDisabled={() => {
            applyAppLockConfig(null);
            setAppLockModal(null);
            showToast('已关闭应用锁', 'info');
          }}
        />
      ) : null}
    </div>
  );
}
