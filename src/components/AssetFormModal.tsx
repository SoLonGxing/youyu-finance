import { useState } from 'react';
import type { FormEvent } from 'react';
import { Building2, Check, ChevronDown, Wallet } from 'lucide-react';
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
import type { ToneStyle } from './ui';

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

export function AssetFormModal({ asset, onClose }: { asset?: Asset; onClose: () => void }) {
  const { data, today, saveAsset } = useApp();
  const isEdit = Boolean(asset);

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

  const dictionary = data.institutions;
  const suggestions = dictionary[category] ?? [];
  const allInstitutions = Array.from(
    new Set([
      ...Object.values(dictionary).flat(),
      ...data.assets.map((item) => item.institution),
    ]),
  ).filter(Boolean);
  const natureMeta = ASSET_NATURES[nature];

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

  const cardLast4Field = (
    <div className="field">
      <label className="field-label" htmlFor="asset-card-last4">
        {labelFor('cardLast4', '卡号尾号')}
        <span className="field-optional">选填</span>
      </label>
      <input
        id="asset-card-last4"
        className={`input ${errors.cardLast4 ? 'has-error' : ''}`}
        value={cardLast4}
        onChange={(event) => {
          setCardLast4(event.target.value.replace(/\D/g, '').slice(0, 4));
          if (errors.cardLast4) setErrors((prev) => ({ ...prev, cardLast4: undefined }));
        }}
        inputMode="numeric"
        maxLength={4}
        placeholder="4 位数字"
        autoComplete="off"
      />
      {errors.cardLast4 ? (
        <p className="field-error">{errors.cardLast4}</p>
      ) : (
        <p className="field-hint">
          {isBankCard
            ? '选填，卡号后四位；银行卡只记录卡片本身，不记录卡内余额。'
            : '选填，卡号后四位，方便区分多张卡。'}
        </p>
      )}
    </div>
  );

  const annualRateField = (
    <div className="field">
      <label className="field-label" htmlFor="asset-annual-rate">
        {labelFor('annualRate', '年利率')}
        <span className="field-optional">选填</span>
      </label>
      <div className="input-affix">
        <input
          id="asset-annual-rate"
          className={`input ${errors.annualRate ? 'has-error' : ''}`}
          value={annualRate}
          onChange={(event) => {
            setAnnualRate(event.target.value);
            if (errors.annualRate) setErrors((prev) => ({ ...prev, annualRate: undefined }));
          }}
          inputMode="decimal"
          placeholder="例如 2.35"
          autoComplete="off"
        />
        <span className="affix-suffix">%</span>
      </div>
      {errors.annualRate ? (
        <p className="field-error">{errors.annualRate}</p>
      ) : (
        <p className="field-hint">填写百分比数字，例如 2.35 表示 2.35%。</p>
      )}
    </div>
  );

  const startDateField = (
    <div className="field">
      <label className="field-label" htmlFor="asset-start-date">
        {labelFor('startDate', '起息日')}
      </label>
      <input
        id="asset-start-date"
        type="date"
        className={`input ${errors.startDate ? 'has-error' : ''}`}
        value={startDate}
        onChange={(event) => {
          setStartDate(event.target.value);
          if (errors.startDate) setErrors((prev) => ({ ...prev, startDate: undefined }));
        }}
        autoComplete="off"
      />
      {errors.startDate ? (
        <p className="field-error">{errors.startDate}</p>
      ) : (
        <p className="field-hint">{labelFor('startDate', '起息日')}默认今天，可修改。</p>
      )}
    </div>
  );

  const costBasisField = (
    <div className="field">
      <label className="field-label" htmlFor="asset-cost-basis">
        {labelFor('costBasis', '投入本金')}
        <span className="field-optional">选填</span>
      </label>
      <div className="input-affix">
        <span>¥</span>
        <input
          id="asset-cost-basis"
          className={`input ${errors.costBasis ? 'has-error' : ''}`}
          value={costBasis}
          onChange={(event) => {
            setCostBasis(event.target.value);
            if (errors.costBasis) setErrors((prev) => ({ ...prev, costBasis: undefined }));
          }}
          inputMode="decimal"
          placeholder="0.00"
          autoComplete="off"
        />
      </div>
      {errors.costBasis ? (
        <p className="field-error">{errors.costBasis}</p>
      ) : (
        <p className="field-hint">
          {category === 'insurance'
            ? '选填，填写目前累计已交的保费。'
            : '选填，用于记录投入本金或购入成本。'}
        </p>
      )}
    </div>
  );

  const purchaseDateField = (
    <div className="field">
      <label className="field-label" htmlFor="asset-purchase-date">
        {labelFor('purchaseDate', '购入日期')}
        <span className="field-optional">选填</span>
      </label>
      <input
        id="asset-purchase-date"
        type="date"
        className={`input ${errors.purchaseDate ? 'has-error' : ''}`}
        value={purchaseDate}
        onChange={(event) => {
          setPurchaseDate(event.target.value);
          if (errors.purchaseDate) setErrors((prev) => ({ ...prev, purchaseDate: undefined }));
        }}
        autoComplete="off"
      />
      {errors.purchaseDate ? (
        <p className="field-error">{errors.purchaseDate}</p>
      ) : (
        <p className="field-hint">选填，方便之后计算持有时间和收益。</p>
      )}
    </div>
  );

  const maturityDateField = (
    <div className="field">
      <label className="field-label" htmlFor="asset-maturity-date">
        {labelFor('maturityDate', '到期日')}
      </label>
      <input
        id="asset-maturity-date"
        type="date"
        className={`input ${errors.maturityDate ? 'has-error' : ''}`}
        value={maturityDate}
        onChange={(event) => {
          setMaturityDate(event.target.value);
          if (errors.maturityDate) {
            setErrors((prev) => ({ ...prev, maturityDate: undefined }));
          }
        }}
        autoComplete="off"
      />
      {errors.maturityDate ? (
        <p className="field-error">{errors.maturityDate}</p>
      ) : (
        <p className="field-hint">默认今天，可修改；没有固定期限可点下方「无到期日」。</p>
      )}
      <div className="suggest-chips">
        <button
          type="button"
          className={`chip chip-sm ${maturityDate === DEFAULT_MATURITY_DATE ? 'active' : ''}`}
          onClick={() => {
            setMaturityDate(DEFAULT_MATURITY_DATE);
            if (errors.maturityDate) {
              setErrors((prev) => ({ ...prev, maturityDate: undefined }));
            }
          }}
        >
          无到期日（9999/12/31）
        </button>
      </div>
    </div>
  );

  const maturityInterestField = (
    <div className="field">
      <label className="field-label" htmlFor="asset-maturity-interest">
        {labelFor('maturityInterest', '到期利息')}
        <span className="field-optional">选填</span>
      </label>
      <div className="input-affix">
        <span>¥</span>
        <input
          id="asset-maturity-interest"
          className={`input ${errors.maturityInterest ? 'has-error' : ''}`}
          value={maturityInterest}
          onChange={(event) => {
            setMaturityInterest(event.target.value);
            if (errors.maturityInterest) {
              setErrors((prev) => ({ ...prev, maturityInterest: undefined }));
            }
          }}
          inputMode="decimal"
          placeholder="0.00"
          autoComplete="off"
        />
      </div>
      {errors.maturityInterest ? (
        <p className="field-error">{errors.maturityInterest}</p>
      ) : (
        <p className="field-hint">到期时预计能拿到的利息 / 收益，没有可留空（按 0 显示）。</p>
      )}
    </div>
  );

  const insuranceTypeField = (
    <div className="field">
      <label className="field-label" htmlFor="asset-insurance-type">
        {labelFor('insuranceType', '险种类型')}
        <span className="field-optional">选填</span>
      </label>
      <div className="select-wrap">
        <select
          id="asset-insurance-type"
          className="select"
          value={insuranceType}
          onChange={(event) => setInsuranceType(event.target.value)}
        >
          <option value="">请选择险种</option>
          {['重疾险', '医疗险', '寿险', '意外险', '年金险', '财产险', '其他'].map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <ChevronDown size={15} className="select-chevron" />
      </div>
    </div>
  );

  const policyNumberField = (
    <div className="field">
      <label className="field-label" htmlFor="asset-policy-number">
        {labelFor('policyNumber', '保单号')}
        <span className="field-optional">选填</span>
      </label>
      <input
        id="asset-policy-number"
        className="input"
        value={policyNumber}
        onChange={(event) => setPolicyNumber(event.target.value)}
        placeholder="例如：P123456789"
        maxLength={40}
        autoComplete="off"
      />
    </div>
  );

  const coverageAmountField = (
    <div className="field">
      <label className="field-label" htmlFor="asset-coverage-amount">
        {labelFor('coverageAmount', '保额')}
        <span className="field-optional">选填</span>
      </label>
      <div className="input-affix">
        <span>¥</span>
        <input
          id="asset-coverage-amount"
          className={`input ${errors.coverageAmount ? 'has-error' : ''}`}
          value={coverageAmount}
          onChange={(event) => {
            setCoverageAmount(event.target.value);
            if (errors.coverageAmount) {
              setErrors((prev) => ({ ...prev, coverageAmount: undefined }));
            }
          }}
          inputMode="decimal"
          placeholder="0.00"
          autoComplete="off"
        />
      </div>
      {errors.coverageAmount ? (
        <p className="field-error">{errors.coverageAmount}</p>
      ) : (
        <p className="field-hint">出险时最高可赔付金额，不计入总资产。</p>
      )}
    </div>
  );

  const annualPremiumField = (
    <div className="field">
      <label className="field-label" htmlFor="asset-annual-premium">
        {labelFor('annualPremium', '年缴保费')}
        <span className="field-optional">选填</span>
      </label>
      <div className="input-affix">
        <span>¥</span>
        <input
          id="asset-annual-premium"
          className={`input ${errors.annualPremium ? 'has-error' : ''}`}
          value={annualPremium}
          onChange={(event) => {
            setAnnualPremium(event.target.value);
            if (errors.annualPremium) {
              setErrors((prev) => ({ ...prev, annualPremium: undefined }));
            }
          }}
          inputMode="decimal"
          placeholder="0.00"
          autoComplete="off"
        />
      </div>
      {errors.annualPremium ? (
        <p className="field-error">{errors.annualPremium}</p>
      ) : (
        <p className="field-hint">按年缴纳的保费金额，可按实际填写。</p>
      )}
    </div>
  );

  const premiumPeriodField = (
    <div className="field">
      <label className="field-label" htmlFor="asset-premium-period">
        {labelFor('premiumPeriod', '缴费期间')}
        <span className="field-optional">选填</span>
      </label>
      <input
        id="asset-premium-period"
        className="input"
        value={premiumPeriod}
        onChange={(event) => setPremiumPeriod(event.target.value)}
        placeholder="例如：20 年 / 一次性 / 终身"
        maxLength={20}
        autoComplete="off"
      />
    </div>
  );

  return (
    <Modal
      title={isEdit ? '编辑资产' : '添加资产'}
      subtitle="根据资产类别填写对应信息，并对应到具体的银行或理财机构"
      icon={<Wallet size={20} />}
      onClose={onClose}
    >
      <form className="modal-form" onSubmit={handleSubmit} noValidate>
        <div className="modal-body">
          <div className="field">
            <label className="field-label" htmlFor="asset-name">
              资产名称
            </label>
            <input
              id="asset-name"
              className={`input ${errors.name ? 'has-error' : ''}`}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
              }}
              placeholder={config.namePlaceholder}
              maxLength={30}
              autoFocus
              autoComplete="off"
            />
            {errors.name ? <p className="field-error">{errors.name}</p> : null}
          </div>

          <div className="field">
            <span className="field-label">资产类别</span>
            <div className="choice-grid cols-5">
              {ASSET_CATEGORY_ORDER.map((key) => {
                const meta = ASSET_CATEGORIES[key];
                const Icon = meta.icon;
                const selected = category === key;
                const style: ToneStyle = { '--tone': meta.color, '--tone-soft': meta.soft };
                return (
                  <button
                    key={key}
                    type="button"
                    className={`choice ${selected ? 'selected' : ''}`}
                    style={style}
                    onClick={() => handleSelectCategory(key)}
                    aria-pressed={selected}
                  >
                    <Icon className="choice-icon" size={18} strokeWidth={2} />
                    <span>{meta.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="field-hint">不同资产类别需要填写的字段不同，选择后会显示对应的填写项。</p>
          </div>

          <div className="field">
            <span className="field-label">资产属性</span>
            <div className="choice-grid cols-2" role="group" aria-label="资产属性">
              {ASSET_NATURE_ORDER.map((key) => {
                const meta = ASSET_NATURES[key];
                const Icon = meta.icon;
                const selected = nature === key;
                const style: ToneStyle = { '--tone': meta.color, '--tone-soft': meta.soft };
                return (
                  <button
                    key={key}
                    type="button"
                    className={`choice ${selected ? 'selected' : ''}`}
                    style={style}
                    onClick={() => {
                      setNature(key);
                      setNatureTouched(true);
                    }}
                    aria-pressed={selected}
                  >
                    <Icon className="choice-icon" size={18} strokeWidth={2} />
                    <span>{meta.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="field-hint">
              {natureMeta.label}：{natureMeta.description}。选择「房产车辆」时默认固定资产，可手动调整。
            </p>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="asset-institution">
              {config.institutionLabel}
              <span className="field-required">必填</span>
              <span className="field-label-hint">用于按机构筛选</span>
            </label>
            <div className="input-with-icon">
              <Building2 size={16} />
              <input
                id="asset-institution"
                className={`input ${errors.institution ? 'has-error' : ''}`}
                value={institution}
                onChange={(event) => {
                  setInstitution(event.target.value);
                  if (errors.institution) setErrors((prev) => ({ ...prev, institution: undefined }));
                }}
                placeholder={config.institutionPlaceholder}
                maxLength={30}
                list="institution-options"
                autoComplete="off"
              />
            </div>
            <datalist id="institution-options">
              {allInstitutions.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
            {suggestions.length > 0 ? (
              <div className="suggest-chips">
                {suggestions.map((item) => {
                  const selected = institution.trim() === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      className={`chip chip-sm ${selected ? 'active' : ''}`}
                      onClick={() => {
                        setInstitution(item);
                        if (errors.institution) {
                          setErrors((prev) => ({ ...prev, institution: undefined }));
                        }
                      }}
                    >
                      {selected ? <Check size={12} strokeWidth={2.6} /> : null}
                      {item}
                    </button>
                  );
                })}
              </div>
            ) : null}
            {errors.institution ? (
              <p className="field-error">{errors.institution}</p>
            ) : (
              <p className="field-hint">可在「设置 → 机构字典」中维护常用机构。</p>
            )}
          </div>

          {!isBankCard ? (
            <div className="field">
              <label className="field-label" htmlFor="asset-balance">
                {config.balanceLabel}
              </label>
              <div className="input-affix">
                <span>¥</span>
                <input
                  id="asset-balance"
                  className={`input ${errors.balance ? 'has-error' : ''}`}
                  value={balance}
                  onChange={(event) => {
                    setBalance(event.target.value);
                    if (errors.balance) setErrors((prev) => ({ ...prev, balance: undefined }));
                  }}
                  inputMode="decimal"
                  placeholder="0.00"
                  autoComplete="off"
                />
              </div>
              {errors.balance ? (
                <p className="field-error">{errors.balance}</p>
              ) : (
                <p className="field-hint">{config.balanceHint}</p>
              )}
            </div>
          ) : null}

          {category === 'insurance' ? (
            <>
              <div className="form-grid two">
                {insuranceTypeField}
                {policyNumberField}
              </div>
              <div className="form-grid two">
                {coverageAmountField}
                {annualPremiumField}
              </div>
              <div className="form-grid two">
                {premiumPeriodField}
                {costBasisField}
              </div>
              <div className="form-grid two asset-term-grid">
                {startDateField}
                {maturityDateField}
              </div>
            </>
          ) : (
            <>
              {hasField('cardLast4') ? cardLast4Field : null}

              {hasField('annualRate') && hasField('startDate') ? (
                <div className="form-grid two">
                  {annualRateField}
                  {startDateField}
                </div>
              ) : hasField('annualRate') && hasField('costBasis') ? (
                <div className="form-grid two">
                  {costBasisField}
                  {annualRateField}
                </div>
              ) : hasField('costBasis') && hasField('purchaseDate') ? (
                <div className="form-grid two">
                  {costBasisField}
                  {purchaseDateField}
                </div>
              ) : hasField('annualRate') ? (
                annualRateField
              ) : hasField('costBasis') ? (
                costBasisField
              ) : null}

              {hasField('maturityDate') || hasField('maturityInterest') ? (
                <div className="form-grid two asset-term-grid">
                  {hasField('maturityDate') ? maturityDateField : null}
                  {hasField('maturityInterest') ? maturityInterestField : null}
                </div>
              ) : null}
            </>
          )}

          <div className="field field-last">
            <label className="field-label" htmlFor="asset-note">
              备注
              <span className="field-optional">选填</span>
            </label>
            <input
              id="asset-note"
              className="input"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="例如：工资卡 · 尾号 8821"
              maxLength={80}
              autoComplete="off"
            />
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            取消
          </button>
          <button type="submit" className="btn btn-primary">
            {isEdit ? '保存修改' : '添加资产'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
