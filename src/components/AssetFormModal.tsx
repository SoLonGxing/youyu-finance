import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import { Building2, ChevronDown } from 'lucide-react';
import type { Asset, AssetCategory, AssetNature } from '../types';
import { useApp } from '../context/AppContext';
import {
  ASSET_CATEGORIES,
  ASSET_CATEGORY_ORDER,
  ASSET_NATURES,
  ASSET_NATURE_ORDER,
  defaultAssetNature,
} from '../data/categories';
import { ASSET_CATEGORY_FORM_CONFIG } from '../data/assetFields';
import type { AssetFieldKey } from '../data/assetFields';
import { DEFAULT_MATURITY_DATE, isValidDateKey } from '../lib/date';
import { parseAmount } from '../lib/money';
import { Modal } from './Modal';
import { SheetChips, SheetRow, SheetSection } from './SheetForm';

interface FormErrors {
  name?: string;
  institution?: string;
  balance?: string;
  cardLast4?: string;
  annualRate?: string;
  startDate?: string;
  costBasis?: string;
  purchaseDate?: string;
  maturityDate?: string;
  maturityInterest?: string;
  coverageAmount?: string;
  annualPremium?: string;
}

function parseRateInput(input: string): number | null {
  const cleaned = input.replace(/[,，\s%％]/g, '');
  if (!cleaned) return null;
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const value = Number(cleaned);
  if (!Number.isFinite(value)) return null;
  return Math.round(value * 10000) / 10000;
}

const INSURANCE_TYPE_OPTIONS = ['重疾险', '医疗险', '寿险', '意外险', '年金险', '财产险', '其他'];

export function AssetFormModal({ asset, onClose }: { asset?: Asset; onClose: () => void }) {
  const { data, today, saveAsset } = useApp();
  const isEdit = Boolean(asset);
  const formId = useId();

  const initialCategory = asset?.category ?? 'bank';
  const [name, setName] = useState(asset?.name ?? '');
  const [category, setCategory] = useState<AssetCategory>(initialCategory);
  const [nature, setNature] = useState<AssetNature>(
    asset?.nature ?? defaultAssetNature(initialCategory),
  );
  // 用户手动选过资产属性后，切换类别不再覆盖其选择；否则按类别给默认值
  const [natureTouched, setNatureTouched] = useState(false);
  const [institution, setInstitution] = useState(asset?.institution ?? '');
  const [balance, setBalance] = useState(asset ? String(asset.balance) : '');
  const [maturityDate, setMaturityDate] = useState(asset?.maturityDate ?? today);
  const [maturityInterest, setMaturityInterest] = useState(
    asset && asset.maturityInterest > 0 ? String(asset.maturityInterest) : '',
  );
  const [cardLast4, setCardLast4] = useState(asset?.cardLast4 ?? '');
  const [annualRate, setAnnualRate] = useState(
    asset && asset.annualRate > 0 ? String(asset.annualRate) : '',
  );
  const [startDate, setStartDate] = useState(asset?.startDate || today);
  const [costBasis, setCostBasis] = useState(
    asset && asset.costBasis > 0 ? String(asset.costBasis) : '',
  );
  const [purchaseDate, setPurchaseDate] = useState(asset?.purchaseDate ?? '');
  const [policyNumber, setPolicyNumber] = useState(asset?.policyNumber ?? '');
  const [insuranceType, setInsuranceType] = useState(asset?.insuranceType ?? '');
  const [coverageAmount, setCoverageAmount] = useState(
    asset && asset.coverageAmount > 0 ? String(asset.coverageAmount) : '',
  );
  const [annualPremium, setAnnualPremium] = useState(
    asset && asset.annualPremium > 0 ? String(asset.annualPremium) : '',
  );
  const [premiumPeriod, setPremiumPeriod] = useState(asset?.premiumPeriod ?? '');
  const [note, setNote] = useState(asset?.note ?? '');
  const [errors, setErrors] = useState<FormErrors>({});

  const config = ASSET_CATEGORY_FORM_CONFIG[category];
  const isBankCard = category === 'bank';
  const hasField = (field: AssetFieldKey) => config.fields.includes(field);
  const labelFor = (field: AssetFieldKey, fallback: string) => config.labels[field] ?? fallback;
  const CategoryIcon = ASSET_CATEGORIES[category].icon;

  const dictionary = data.institutions;
  const institutionOptions = Array.from(
    new Set([
      ...(dictionary[category] ?? []),
      ...data.assets
        .filter((item) => item.category === category)
        .map((item) => item.institution),
    ]),
  ).filter(Boolean);

  const clearError = (key: keyof FormErrors) => {
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleSelectCategory = (key: AssetCategory) => {
    setCategory(key);
    if (!natureTouched) setNature(defaultAssetNature(key));
    setErrors({});
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: FormErrors = {};
    const trimmedName = name.trim();
    const trimmedInstitution = institution.trim();
    const parsedBalance = parseAmount(balance);
    const nextMaturityDate = maturityDate.trim() || today;
    const trimmedInterest = maturityInterest.trim();
    const parsedInterest = trimmedInterest === '' ? 0 : parseAmount(trimmedInterest);
    const trimmedCardLast4 = cardLast4.trim();
    const trimmedRate = annualRate.trim();
    const parsedRate = trimmedRate === '' ? 0 : parseRateInput(trimmedRate);
    const trimmedStartDate = startDate.trim();
    const trimmedCostBasis = costBasis.trim();
    const parsedCostBasis = trimmedCostBasis === '' ? 0 : parseAmount(trimmedCostBasis);
    const trimmedPurchaseDate = purchaseDate.trim();
    const trimmedPolicyNumber = policyNumber.trim();
    const trimmedInsuranceType = insuranceType.trim();
    const trimmedCoverage = coverageAmount.trim();
    const parsedCoverage = trimmedCoverage === '' ? 0 : parseAmount(trimmedCoverage);
    const trimmedAnnualPremium = annualPremium.trim();
    const parsedAnnualPremium =
      trimmedAnnualPremium === '' ? 0 : parseAmount(trimmedAnnualPremium);
    const trimmedPremiumPeriod = premiumPeriod.trim();

    if (!trimmedName) nextErrors.name = '请填写资产名称';
    if (!trimmedInstitution) nextErrors.institution = `请填写${config.institutionLabel}`;
    if (!isBankCard && (parsedBalance === null || parsedBalance < 0)) {
      nextErrors.balance = '请输入不小于 0 的正确金额';
    }
    if (!isValidDateKey(nextMaturityDate)) {
      nextErrors.maturityDate = `请选择正确的${labelFor('maturityDate', '到期日')}`;
    }
    if (hasField('maturityInterest') && (parsedInterest === null || parsedInterest < 0)) {
      nextErrors.maturityInterest = '请输入不小于 0 的正确利息金额';
    }
    if (hasField('cardLast4') && trimmedCardLast4 && !/^\d{4}$/.test(trimmedCardLast4)) {
      nextErrors.cardLast4 = '请输入 4 位数字卡号尾号';
    }
    if (hasField('annualRate') && (parsedRate === null || parsedRate < 0 || parsedRate > 100)) {
      nextErrors.annualRate = `请输入 0–100 之间的${labelFor('annualRate', '年利率')}`;
    }
    if (hasField('startDate') && !isValidDateKey(trimmedStartDate)) {
      nextErrors.startDate = `请选择正确的${labelFor('startDate', '起息日')}`;
    }
    if (hasField('costBasis') && (parsedCostBasis === null || parsedCostBasis < 0)) {
      nextErrors.costBasis = '请输入不小于 0 的正确金额';
    }
    if (hasField('purchaseDate') && trimmedPurchaseDate && !isValidDateKey(trimmedPurchaseDate)) {
      nextErrors.purchaseDate = `请选择正确的${labelFor('purchaseDate', '购入日期')}`;
    }
    if (hasField('coverageAmount') && (parsedCoverage === null || parsedCoverage < 0)) {
      nextErrors.coverageAmount = '请输入不小于 0 的正确保额';
    }
    if (hasField('annualPremium') && (parsedAnnualPremium === null || parsedAnnualPremium < 0)) {
      nextErrors.annualPremium = '请输入不小于 0 的正确保费';
    }

    setErrors(nextErrors);
    if (
      Object.keys(nextErrors).length > 0 ||
      (!isBankCard && parsedBalance === null) ||
      parsedInterest === null ||
      parsedCostBasis === null ||
      parsedCoverage === null ||
      parsedAnnualPremium === null
    ) {
      return;
    }

    saveAsset(
      {
        name: trimmedName,
        category,
        nature,
        institution: trimmedInstitution,
        balance: isBankCard ? 0 : (parsedBalance ?? 0),
        maturityDate: nextMaturityDate,
        maturityInterest: hasField('maturityInterest') ? parsedInterest : 0,
        cardLast4: hasField('cardLast4') ? trimmedCardLast4 : '',
        annualRate: hasField('annualRate') && parsedRate !== null ? parsedRate : 0,
        startDate: hasField('startDate') ? trimmedStartDate : '',
        costBasis: hasField('costBasis') && parsedCostBasis !== null ? parsedCostBasis : 0,
        purchaseDate: hasField('purchaseDate') ? trimmedPurchaseDate : '',
        policyNumber: hasField('policyNumber') ? trimmedPolicyNumber : '',
        insuranceType: hasField('insuranceType') ? trimmedInsuranceType : '',
        coverageAmount: hasField('coverageAmount') && parsedCoverage !== null ? parsedCoverage : 0,
        annualPremium:
          hasField('annualPremium') && parsedAnnualPremium !== null ? parsedAnnualPremium : 0,
        premiumPeriod: hasField('premiumPeriod') ? trimmedPremiumPeriod : '',
        note: note.trim(),
      },
      asset?.id,
    );
    onClose();
  };

  const maturityQuickChips = (
    <SheetChips label="快捷选项">
      <button
        type="button"
        className={`sheet-chip ${maturityDate === DEFAULT_MATURITY_DATE ? 'active' : ''}`}
        onClick={() => {
          setMaturityDate(DEFAULT_MATURITY_DATE);
          clearError('maturityDate');
        }}
      >
        无到期日
      </button>
    </SheetChips>
  );

  const costBasisRow = (
    <SheetRow label={labelFor('costBasis', '投入本金')} htmlFor="asset-cost-basis" error={errors.costBasis}>
      <div className="sheet-money">
        <input
          id="asset-cost-basis"
          className="sheet-input sheet-input-num"
          value={costBasis}
          onChange={(event) => {
            setCostBasis(event.target.value);
            clearError('costBasis');
          }}
          inputMode="decimal"
          placeholder="0.00"
          autoComplete="off"
        />
      <span className="sheet-affix">元</span>
                </div>
    </SheetRow>
  );

  return (
    <Modal
      variant="sheet"
      title={isEdit ? '编辑资产' : '添加资产'}
      formId={formId}
      submitLabel="保存"
      onClose={onClose}
    >
      <form id={formId} className="sheet-form" onSubmit={handleSubmit} noValidate>
        <div className="sheet-body">
          <SheetSection title="基本信息">
            <SheetRow label="资产名称" htmlFor="asset-name" error={errors.name}>
              <input
                id="asset-name"
                className="sheet-input"
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  clearError('name');
                }}
                placeholder={config.namePlaceholder}
                maxLength={30}
                autoFocus
                autoComplete="off"
              />
            </SheetRow>

            <SheetRow label="资产类别" htmlFor="asset-category">
              <div className="sheet-select-wrap">
                <CategoryIcon size={17} className="sheet-select-icon" aria-hidden="true" />
                <select
                  id="asset-category"
                  className="sheet-select"
                  value={category}
                  onChange={(event) => handleSelectCategory(event.target.value as AssetCategory)}
                >
                  {ASSET_CATEGORY_ORDER.map((key) => (
                    <option key={key} value={key}>
                      {ASSET_CATEGORIES[key].label}
                    </option>
                  ))}
                </select>
                <ChevronDown size={14} className="sheet-select-chevron" aria-hidden="true" />
              </div>
            </SheetRow>

            <SheetRow label="资产属性">
              <div className="sheet-segment" role="group" aria-label="资产属性">
                {ASSET_NATURE_ORDER.map((key) => {
                  const meta = ASSET_NATURES[key];
                  const selected = nature === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      className={`sheet-segment-btn${selected ? ' active' : ''}`}
                      onClick={() => {
                        setNature(key);
                        setNatureTouched(true);
                      }}
                      aria-pressed={selected}
                    >
                      {meta.label}
                    </button>
                  );
                })}
              </div>
            </SheetRow>

            <SheetRow
              label={config.institutionLabel}
              htmlFor="asset-institution"
              error={errors.institution}
            >
              <div className="sheet-input-with-icon">
                <Building2 size={16} className="sheet-input-icon" aria-hidden="true" />
                <input
                  id="asset-institution"
                  className="sheet-input"
                  value={institution}
                  onChange={(event) => {
                    setInstitution(event.target.value);
                    clearError('institution');
                  }}
                  placeholder={config.institutionPlaceholder}
                  maxLength={30}
                  list="institution-options"
                  autoComplete="off"
                />
              </div>
            </SheetRow>

            {hasField('cardLast4') ? (
              <SheetRow label={labelFor('cardLast4', '卡号尾号')} htmlFor="asset-card-last4" error={errors.cardLast4}>
                <input
                  id="asset-card-last4"
                  className="sheet-input sheet-input-num"
                  value={cardLast4}
                  onChange={(event) => {
                    setCardLast4(event.target.value.replace(/\D/g, '').slice(0, 4));
                    clearError('cardLast4');
                  }}
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="4 位数字"
                  autoComplete="off"
                />
              </SheetRow>
            ) : null}
          </SheetSection>

          <datalist id="institution-options">
            {institutionOptions.map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>

          {category !== 'insurance' && !isBankCard ? (
            <SheetSection title="金额与期限">
              <SheetRow label={config.balanceLabel} htmlFor="asset-balance" error={errors.balance}>
                <div className="sheet-money">
                  <input
                    id="asset-balance"
                    className="sheet-input sheet-input-num"
                    value={balance}
                    onChange={(event) => {
                      setBalance(event.target.value);
                      clearError('balance');
                    }}
                    inputMode="decimal"
                    placeholder="0.00"
                    autoComplete="off"
                  />
                <span className="sheet-affix">元</span>
                </div>
              </SheetRow>

              {hasField('costBasis') ? costBasisRow : null}

              {hasField('annualRate') ? (
                <SheetRow
                  label={labelFor('annualRate', '年利率')}
                  htmlFor="asset-annual-rate"
                  error={errors.annualRate}
                >
                  <div className="sheet-money">
                    <input
                      id="asset-annual-rate"
                      className="sheet-input sheet-input-num"
                      value={annualRate}
                      onChange={(event) => {
                        setAnnualRate(event.target.value);
                        clearError('annualRate');
                      }}
                      inputMode="decimal"
                      placeholder="0.00"
                      autoComplete="off"
                    />
                    <span className="sheet-affix">%</span>
                  </div>
                </SheetRow>
              ) : null}

              {hasField('startDate') ? (
                <SheetRow
                  label={labelFor('startDate', '起息日')}
                  htmlFor="asset-start-date"
                  error={errors.startDate}
                >
                  <input
                    id="asset-start-date"
                    type="date"
                    className="sheet-input sheet-input-date"
                    value={startDate}
                    onChange={(event) => {
                      setStartDate(event.target.value);
                      clearError('startDate');
                    }}
                    autoComplete="off"
                  />
                </SheetRow>
              ) : null}

              {hasField('purchaseDate') ? (
                <SheetRow
                  label={labelFor('purchaseDate', '购入日期')}
                  htmlFor="asset-purchase-date"
                  error={errors.purchaseDate}
                >
                  <input
                    id="asset-purchase-date"
                    type="date"
                    className="sheet-input sheet-input-date"
                    value={purchaseDate}
                    onChange={(event) => {
                      setPurchaseDate(event.target.value);
                      clearError('purchaseDate');
                    }}
                    autoComplete="off"
                  />
                </SheetRow>
              ) : null}

              {hasField('maturityDate') ? (
                <>
                  <SheetRow
                    label={labelFor('maturityDate', '到期日')}
                    htmlFor="asset-maturity-date"
                    error={errors.maturityDate}
                  >
                    <input
                      id="asset-maturity-date"
                      type="date"
                      className="sheet-input sheet-input-date"
                      value={maturityDate}
                      onChange={(event) => {
                        setMaturityDate(event.target.value);
                        clearError('maturityDate');
                      }}
                      autoComplete="off"
                    />
                  </SheetRow>
                  {maturityQuickChips}
                </>
              ) : null}

              {hasField('maturityInterest') ? (
                <SheetRow
                  label={labelFor('maturityInterest', '到期利息')}
                  htmlFor="asset-maturity-interest"
                  error={errors.maturityInterest}
                >
                  <div className="sheet-money">
                    <input
                      id="asset-maturity-interest"
                      className="sheet-input sheet-input-num"
                      value={maturityInterest}
                      onChange={(event) => {
                        setMaturityInterest(event.target.value);
                        clearError('maturityInterest');
                      }}
                      inputMode="decimal"
                      placeholder="0.00"
                      autoComplete="off"
                    />
                  <span className="sheet-affix">元</span>
                </div>
                </SheetRow>
              ) : null}
            </SheetSection>
          ) : null}

          {category === 'insurance' ? (
            <>
              <SheetSection title="保险信息">
                <SheetRow label={labelFor('insuranceType', '险种类型')} htmlFor="asset-insurance-type">
                  <div className="sheet-select-wrap">
                    <select
                      id="asset-insurance-type"
                      className="sheet-select"
                      value={insuranceType}
                      onChange={(event) => setInsuranceType(event.target.value)}
                    >
                      <option value="">未选择</option>
                      {INSURANCE_TYPE_OPTIONS.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={14} className="sheet-select-chevron" aria-hidden="true" />
                  </div>
                </SheetRow>

                <SheetRow label={labelFor('policyNumber', '保单号')} htmlFor="asset-policy-number">
                  <input
                    id="asset-policy-number"
                    className="sheet-input"
                    value={policyNumber}
                    onChange={(event) => setPolicyNumber(event.target.value)}
                    placeholder="选填"
                    maxLength={40}
                    autoComplete="off"
                  />
                </SheetRow>

                <SheetRow
                  label={labelFor('coverageAmount', '保额')}
                  htmlFor="asset-coverage-amount"
                  error={errors.coverageAmount}
                >
                  <div className="sheet-money">
                    <input
                      id="asset-coverage-amount"
                      className="sheet-input sheet-input-num"
                      value={coverageAmount}
                      onChange={(event) => {
                        setCoverageAmount(event.target.value);
                        clearError('coverageAmount');
                      }}
                      inputMode="decimal"
                      placeholder="0.00"
                      autoComplete="off"
                    />
                  <span className="sheet-affix">元</span>
                </div>
                </SheetRow>

                <SheetRow
                  label={labelFor('annualPremium', '年缴保费')}
                  htmlFor="asset-annual-premium"
                  error={errors.annualPremium}
                >
                  <div className="sheet-money">
                    <input
                      id="asset-annual-premium"
                      className="sheet-input sheet-input-num"
                      value={annualPremium}
                      onChange={(event) => {
                        setAnnualPremium(event.target.value);
                        clearError('annualPremium');
                      }}
                      inputMode="decimal"
                      placeholder="0.00"
                      autoComplete="off"
                    />
                  <span className="sheet-affix">元</span>
                </div>
                </SheetRow>

                <SheetRow label={labelFor('premiumPeriod', '缴费期间')} htmlFor="asset-premium-period">
                  <input
                    id="asset-premium-period"
                    className="sheet-input"
                    value={premiumPeriod}
                    onChange={(event) => setPremiumPeriod(event.target.value)}
                    placeholder="如 20 年 / 一次性"
                    maxLength={20}
                    autoComplete="off"
                  />
                </SheetRow>

                {costBasisRow}
              </SheetSection>

              <SheetSection title="金额与日期">
                <SheetRow label={config.balanceLabel} htmlFor="asset-balance" error={errors.balance}>
                  <div className="sheet-money">
                    <input
                      id="asset-balance"
                      className="sheet-input sheet-input-num"
                      value={balance}
                      onChange={(event) => {
                        setBalance(event.target.value);
                        clearError('balance');
                      }}
                      inputMode="decimal"
                      placeholder="0.00"
                      autoComplete="off"
                    />
                  <span className="sheet-affix">元</span>
                </div>
                </SheetRow>

                <SheetRow
                  label={labelFor('startDate', '生效日期')}
                  htmlFor="asset-start-date"
                  error={errors.startDate}
                >
                  <input
                    id="asset-start-date"
                    type="date"
                    className="sheet-input sheet-input-date"
                    value={startDate}
                    onChange={(event) => {
                      setStartDate(event.target.value);
                      clearError('startDate');
                    }}
                    autoComplete="off"
                  />
                </SheetRow>

                <SheetRow
                  label={labelFor('maturityDate', '保障到期日')}
                  htmlFor="asset-maturity-date"
                  error={errors.maturityDate}
                >
                  <input
                    id="asset-maturity-date"
                    type="date"
                    className="sheet-input sheet-input-date"
                    value={maturityDate}
                    onChange={(event) => {
                      setMaturityDate(event.target.value);
                      clearError('maturityDate');
                    }}
                    autoComplete="off"
                  />
                </SheetRow>
                {maturityQuickChips}
              </SheetSection>
            </>
          ) : null}

          <SheetSection title="其他">
            <SheetRow label="备注" htmlFor="asset-note">
              <input
                id="asset-note"
                className="sheet-input"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="选填"
                maxLength={80}
                autoComplete="off"
              />
            </SheetRow>
          </SheetSection>
        </div>
      </form>
    </Modal>
  );
}
