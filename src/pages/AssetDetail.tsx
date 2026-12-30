import { ArrowLeft, Building2, Pencil, Trash2, Wallet } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ASSET_CATEGORIES, ASSET_NATURES } from '../data/categories';
import { ASSET_CATEGORY_FORM_CONFIG, assetCategorySupports, assetFieldLabel } from '../data/assetFields';
import { DEFAULT_MATURITY_DATE, formatMonthDayFromIso, formatSlashDate } from '../lib/date';
import { Amount, EmptyState } from '../components/ui';

/**
 * 资产详情页（隐藏页面，不在侧边栏 / 底部导航中）：
 * 在资产列表点击任意资产卡片进入，查看完整信息并编辑 / 删除。
 */
export function AssetDetail({ assetId }: { assetId: string | null }) {
  const { data, navigate, openModal, requestConfirm, deleteAsset } = useApp();
  const asset = assetId ? data.assets.find((item) => item.id === assetId) : undefined;
  const category = asset?.category ?? 'other';
  const categoryMeta = ASSET_CATEGORIES[category];
  const categoryConfig = ASSET_CATEGORY_FORM_CONFIG[category];

  const handleDelete = () => {
    if (!asset) return;
    requestConfirm({
      title: '删除这笔资产？',
      description: `「${asset.name}」（${asset.institution}）将从资产列表中移除，总资产与净资产也会同步减少，删除后无法恢复。`,
      confirmLabel: '删除资产',
      tone: 'danger',
      onConfirm: () => {
        deleteAsset(asset.id);
        navigate('assets');
      },
    });
  };

  return (
    <div className="page-stack asset-detail">
      <div className="detail-top">
        <button type="button" className="link-btn detail-back" onClick={() => navigate('assets')}>
          <ArrowLeft size={16} />
          返回资产列表
        </button>
      </div>

      {asset ? (
        <>
          <section className="card asset-hero-card" aria-label="资产概览">
            <div className="asset-hero-badges">
              <span
                className="entity-badge"
                style={{
                  background: categoryMeta.soft,
                  color: categoryMeta.color,
                }}
              >
                {categoryMeta.label}
              </span>
              <span
                className="entity-badge"
                style={{
                  background: ASSET_NATURES[asset.nature].soft,
                  color: ASSET_NATURES[asset.nature].color,
                }}
              >
                {ASSET_NATURES[asset.nature].label}
              </span>
            </div>

            <h2 className="asset-hero-name">{asset.name}</h2>
            <p className="asset-hero-inst">
              <Building2 size={14} />
              {asset.institution}
            </p>

            {asset.category === 'bank' ? null : (
              <>
                <p className="asset-hero-label">{categoryConfig.balanceLabel}</p>
                <div className="asset-hero-amount">
                  <Amount value={asset.balance} />
                </div>
              </>
            )}

            <div className="asset-hero-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => openModal({ type: 'asset', asset })}
              >
                <Pencil size={15} />
                编辑资产
              </button>
              <button type="button" className="btn btn-secondary asset-delete-btn" onClick={handleDelete}>
                <Trash2 size={15} />
                删除资产
              </button>
            </div>
          </section>

          <section className="card detail-card" aria-label="资产信息">
            <h3 className="detail-card-title">资产信息</h3>
            <dl className="detail-list">
              <div className="detail-row">
                <dt>资产类别</dt>
                <dd>{categoryMeta.label}</dd>
              </div>
              <div className="detail-row">
                <dt>资产属性</dt>
                <dd>{ASSET_NATURES[asset.nature].label}</dd>
              </div>
              <div className="detail-row">
                <dt>{categoryConfig.institutionLabel}</dt>
                <dd>{asset.institution}</dd>
              </div>
              {assetCategorySupports(category, 'insuranceType') && asset.insuranceType ? (
                <div className="detail-row">
                  <dt>{assetFieldLabel(category, 'insuranceType', '险种类型')}</dt>
                  <dd>{asset.insuranceType}</dd>
                </div>
              ) : null}
              {assetCategorySupports(category, 'policyNumber') && asset.policyNumber ? (
                <div className="detail-row">
                  <dt>{assetFieldLabel(category, 'policyNumber', '保单号')}</dt>
                  <dd>{asset.policyNumber}</dd>
                </div>
              ) : null}
              {assetCategorySupports(category, 'coverageAmount') && asset.coverageAmount > 0 ? (
                <div className="detail-row">
                  <dt>{assetFieldLabel(category, 'coverageAmount', '保额')}</dt>
                  <dd>
                    <Amount value={asset.coverageAmount} />
                  </dd>
                </div>
              ) : null}
              {assetCategorySupports(category, 'annualPremium') && asset.annualPremium > 0 ? (
                <div className="detail-row">
                  <dt>{assetFieldLabel(category, 'annualPremium', '年缴保费')}</dt>
                  <dd>
                    <Amount value={asset.annualPremium} />
                  </dd>
                </div>
              ) : null}
              {assetCategorySupports(category, 'premiumPeriod') && asset.premiumPeriod ? (
                <div className="detail-row">
                  <dt>{assetFieldLabel(category, 'premiumPeriod', '缴费期间')}</dt>
                  <dd>{asset.premiumPeriod}</dd>
                </div>
              ) : null}
              {assetCategorySupports(category, 'cardLast4') && asset.cardLast4 ? (
                <div className="detail-row">
                  <dt>{assetFieldLabel(category, 'cardLast4', '卡号尾号')}</dt>
                  <dd>{asset.cardLast4}</dd>
                </div>
              ) : null}
              {assetCategorySupports(category, 'annualRate') && asset.annualRate > 0 ? (
                <div className="detail-row">
                  <dt>{assetFieldLabel(category, 'annualRate', '年利率')}</dt>
                  <dd>{asset.annualRate}%</dd>
                </div>
              ) : null}
              {assetCategorySupports(category, 'startDate') && asset.startDate ? (
                <div className="detail-row">
                  <dt>{assetFieldLabel(category, 'startDate', '起息日')}</dt>
                  <dd>{formatSlashDate(asset.startDate)}</dd>
                </div>
              ) : null}
              {assetCategorySupports(category, 'costBasis') && asset.costBasis > 0 ? (
                <div className="detail-row">
                  <dt>{assetFieldLabel(category, 'costBasis', '投入本金')}</dt>
                  <dd>
                    <Amount value={asset.costBasis} />
                  </dd>
                </div>
              ) : null}
              {assetCategorySupports(category, 'purchaseDate') && asset.purchaseDate ? (
                <div className="detail-row">
                  <dt>{assetFieldLabel(category, 'purchaseDate', '购入日期')}</dt>
                  <dd>{formatSlashDate(asset.purchaseDate)}</dd>
                </div>
              ) : null}
              {assetCategorySupports(category, 'maturityDate') ? (
                <div className="detail-row">
                  <dt>{assetFieldLabel(category, 'maturityDate', '到期日')}</dt>
                  <dd>
                    {formatSlashDate(asset.maturityDate)}
                    {asset.maturityDate === DEFAULT_MATURITY_DATE ? (
                      <span className="detail-tag">无到期日</span>
                    ) : null}
                  </dd>
                </div>
              ) : null}
              {assetCategorySupports(category, 'maturityInterest') ? (
                <div className="detail-row">
                  <dt>{assetFieldLabel(category, 'maturityInterest', '到期利息')}</dt>
                  <dd>
                    <Amount value={asset.maturityInterest} />
                  </dd>
                </div>
              ) : null}
              {asset.note ? (
                <div className="detail-row">
                  <dt>备注</dt>
                  <dd>{asset.note}</dd>
                </div>
              ) : null}
            </dl>
          </section>

          <p className="detail-foot">更新于 {formatMonthDayFromIso(asset.updatedAt)}</p>
        </>
      ) : (
        <div className="card empty-card">
          <EmptyState
            icon={Wallet}
            title="没有找到这笔资产"
            description="它可能已被删除，或者数据已恢复为其他备份。"
            action={
              <button type="button" className="btn btn-primary" onClick={() => navigate('assets')}>
                返回资产列表
              </button>
            }
          />
        </div>
      )}
    </div>
  );
}
