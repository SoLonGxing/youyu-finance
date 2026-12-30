import { useState } from 'react';
import type { FormEvent } from 'react';
import { ScanFace, ShieldCheck } from 'lucide-react';
import { LogoMark } from './Logo';
import { PIN_MAX_LENGTH, isAppLockSupported, unlockWithFaceId, verifyPin } from '../lib/appLock';
import type { AppLockConfig } from '../lib/appLock';

/**
 * 应用锁全屏界面：未解锁前只渲染这张卡片，不渲染主界面和任何金额数据。
 * 支持 Face ID（WebAuthn 平台验证器）与备用 PIN 码。
 */
export function AppLockScreen({
  config: initialConfig,
  onUnlocked,
}: {
  config: AppLockConfig;
  onUnlocked: (config: AppLockConfig) => void;
}) {
  const [config, setConfig] = useState(initialConfig);
  const faceIdAvailable = isAppLockSupported();
  const [faceBusy, setFaceBusy] = useState(false);
  const [pinOpen, setPinOpen] = useState(!faceIdAvailable);
  const [pin, setPin] = useState('');
  const [pinBusy, setPinBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFaceUnlock = async () => {
    if (faceBusy) return;
    setError(null);
    setFaceBusy(true);
    const result = await unlockWithFaceId(config);
    setConfig(result.config);
    if (result.ok) {
      onUnlocked(result.config);
      return;
    }
    setError(result.error ?? 'Face ID 验证未通过，请重试或使用 PIN 码');
    setFaceBusy(false);
  };

  const handlePinUnlock = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pinBusy) return;
    setError(null);
    setPinBusy(true);
    const result = await verifyPin(pin, config);
    setConfig(result.config);
    if (result.ok) {
      onUnlocked(result.config);
      return;
    }
    setError(result.error ?? 'PIN 码不正确');
    setPin('');
    setPinBusy(false);
  };

  return (
    <div className="app-lock-screen" role="dialog" aria-modal="true" aria-label="有余已锁定">
      <div className="app-lock-card">
        <div className="app-lock-logo" aria-hidden="true">
          <LogoMark size={56} />
        </div>
        <p className="app-lock-kicker">有余 · 个人理财小助手</p>
        <h1>应用已锁定</h1>
        <p className="app-lock-desc">请先验证身份，再查看你的资产与计划</p>

        {error ? (
          <p className="app-lock-error" role="alert">
            {error}
          </p>
        ) : null}

        {faceIdAvailable ? (
          <button
            type="button"
            className="btn btn-primary app-lock-face-btn"
            onClick={() => {
              void handleFaceUnlock();
            }}
            disabled={faceBusy || pinBusy}
          >
            <ScanFace size={19} />
            {faceBusy ? '正在等待 Face ID…' : '使用 Face ID 解锁'}
          </button>
        ) : (
          <p className="app-lock-unavailable">当前是电脑环境，不调用 Face ID，请使用备用 PIN 码解锁。</p>
        )}

        {pinOpen ? (
          <form className="app-lock-pin-form" onSubmit={handlePinUnlock}>
            <label htmlFor="app-lock-pin">备用 PIN 码</label>
            <div className="app-lock-pin-row">
              <input
                id="app-lock-pin"
                className="input"
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                maxLength={PIN_MAX_LENGTH}
                placeholder="4–6 位数字"
                value={pin}
                onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, PIN_MAX_LENGTH))}
                autoFocus
              />
              <button
                type="submit"
                className="btn btn-primary"
                disabled={pinBusy || faceBusy || pin.length < 4}
              >
                {pinBusy ? '验证中…' : '解锁'}
              </button>
            </div>
          </form>
        ) : faceIdAvailable ? (
          <button
            type="button"
            className="link-btn app-lock-pin-toggle"
            onClick={() => {
              setPinOpen(true);
              setError(null);
            }}
            disabled={faceBusy}
          >
            使用备用 PIN 码解锁
          </button>
        ) : null}

        <p className="app-lock-note">
          <ShieldCheck size={14} />
          <span>Face ID 由 iOS 系统验证，人脸数据不会离开你的手机；切到后台超过 1 分钟会自动重新上锁。</span>
        </p>
      </div>
    </div>
  );
}
