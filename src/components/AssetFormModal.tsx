import { useState } from 'react';
import type { FormEvent } from 'react';
import { Building2, Check, Wallet } from 'lucide-react';
import type { Asset, AssetCategory, AssetNature } from '../types';
import { useApp } from '../context/AppContext';
import {
  ALL_INSTITUTION_SUGGESTIONS,
  ASSET_CATEGORIES,
  ASSET_CATEGORY_ORDER,
  ASSET_NATURES,
  ASSET_NATURE_ORDER,
  defaultAssetNature,
  INSTITUTION_SUGGESTIONS,
} from '../data/categories';
import { DEFAULT_MATURITY_DATE, isValidDateKey } from '../lib/date';
import { parseAmount } from '../lib/money';
import { Modal } from './Modal';
import type { ToneStyle } from './ui';

interface FormErrors {
  name?: string;
  institution?: string;
  balance?: string;
  maturityDate?: string;
  maturityInterest?: string;
}

export function AssetFormModal({ asset, onClose }: { asset?: Asset; onClose: () => void }) {
  const { saveAsset } = useApp();
  const isEdit = Boolean(asset);

  const [name, setName] = useState(asset?.name ?? '');
  const [category, setCategory] = useState<AssetCategory>(asset?.category ?? 'bank');
  const [nature, setNature] = useState<AssetNature>(
    asset?.nature ?? defaultAssetNature(asset?.category ?? 'bank'),
  );
  // 用户手动选过资产属性后，切换类别不再覆盖其选择；否则按类别给默认值
  const [natureTouched, setNatureTouched] = useState(false);
  const [institution, setInstitution] = useState(asset?.institution ?? '');
  const [balance, setBalance] = useState(asset ? String(asset.balance) : '');
  const [maturityDate, setMaturityDate] = useState(asset?.maturityDate ?? DEFAULT_MATURITY_DATE);
  const [maturityInterest, setMaturityInterest] = useState(
    asset && asset.maturityInterest > 0 ? String(asset.maturityInterest) : '',
  );
  const [note, setNote] = useState(asset?.note ?? '');
  const [errors, setErrors] = useState<FormErrors>({});

  const suggestions = INSTITUTION_SUGGESTIONS[category];
  const natureMeta = ASSET_NATURES[nature];

  const handleSelectCategory = (key: AssetCategory) => {
    setCategory(key);
    if (!natureTouched) setNature(defaultAssetNature(key));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: FormErrors = {};
    const trimmedName = name.trim();
    const trimmedInstitution = institution.trim();
    const parsedBalance = parseAmount(balance);
    const nextMaturityDate = maturityDate.trim() || DEFAULT_MATURITY_DATE;
    const trimmedInterest = maturityInterest.trim();
    const parsedInterest = trimmedInterest === '' ? 0 : parseAmount(trimmedInterest);

    if (!trimmedName) nextErrors.name = '请填写资产名称';
    if (!trimmedInstitution) nextErrors.institution = '请填写所属银行、理财公司或其他机构';
    if (parsedBalance === null || parsedBalance < 0) {
      nextErrors.balance = '请输入不小于 0 的正确金额';
    }
    if (!isValidDateKey(nextMaturityDate)) {
      nextErrors.maturityDate = '请选择正确的到期日（无到期日保持默认 9999-12-31）';
    }
    if (parsedInterest === null || parsedInterest < 0) {
      nextErrors.maturityInterest = '请输入不小于 0 的正确利息金额';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || parsedBalance === null || parsedInterest === null) return;

    saveAsset(
      {
        name: trimmedName,
        category,
        nature,
        institution: trimmedInstitution,
        balance: parsedBalance,
        maturityDate: nextMaturityDate,
        maturityInterest: parsedInterest,
        note: note.trim(),
      },
      asset?.id,
    );
    onClose();
  };

  return (
    <Modal
      title={isEdit ? '编辑资产' : '添加资产'}
      subtitle="按账户余额记录，并对应到具体的银行或理财机构"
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
              placeholder="例如：招商银行储蓄卡、朝朝宝"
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
              所属机构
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
                placeholder={suggestions.length > 0 ? '选择下方常见机构，或直接输入' : '直接输入所属机构'}
                maxLength={30}
                list="institution-options"
                autoComplete="off"
              />
            </div>
            <datalist id="institution-options">
              {ALL_INSTITUTION_SUGGESTIONS.map((item) => (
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
            {errors.institution ? <p className="field-error">{errors.institution}</p> : null}
          </div>

          <div className="field">
            <label className="field-label" htmlFor="asset-balance">
              当前余额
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
              <p className="field-hint">按你此刻看到的账户余额填写，之后可以随时更新。</p>
            )}
          </div>

          <div className="form-grid two asset-term-grid">
            <div className="field">
              <label className="field-label" htmlFor="asset-maturity-date">
                到期日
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
                <p className="field-hint">活期等没有到期日的产品保持默认 9999/12/31 即可。</p>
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

            <div className="field">
              <label className="field-label" htmlFor="asset-maturity-interest">
                到期利息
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
                <p className="field-hint">到期时预计能拿到的利息，没有可留空（按 0 显示）。</p>
              )}
            </div>
          </div>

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
