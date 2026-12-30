import { useState } from 'react';
import type { FormEvent } from 'react';
import { Info, ScanFace, ShieldCheck } from 'lucide-react';
import { Modal } from './Modal';
import {
  PIN_MAX_LENGTH,
  appLockErrorMessage,
  clearAppLock,
  enableAppLock,
  isAppLockSupported,
  isPlatformAuthenticatorAvailable,
  loadAppLock,
  unlockWithFaceId,
  validatePin,
  verifyPin,
} from '../lib/appLock';
import type { AppLockConfig } from '../lib/appLock';

/** 开启 / 关闭人脸识别解锁的弹窗；锁配置只保存在本机，不进备份 JSON */
export function AppLockModal({
  mode,
  onClose,
  onEnabled,
  onDisabled,
}: {
  mode: 'setup' | 'disable';
  onClose: () => void;
  onEnabled: (config: AppLockConfig) => void;
  onDisabled: () => void;
}) {
  const [pin, setPin] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const faceIdAvailable = isAppLockSupported();
  const [disablePinMode, setDisablePinMode] = useState(!faceIdAvailable);
  const [disablePin, setDisablePin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSetup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setError(null);
    const pinProblem = validatePin(pin);
    if (pinProblem) {
      setError(pinProblem);
      return;
    }
    if (pin !== pinConfirm) {
      setError('两次输入的 PIN 码不一致');
      return;
    }
    setBusy(true);
    try {
      const available = await isPlatformAuthenticatorAvailable();
      if (!available) {
        setError('当前设备没有可用的 Face ID / 触控 ID，无法开启人脸识别解锁');
        setBusy(false);
        return;
      }
      const config = await enableAppLock(pin);
      onEnabled(config);
    } catch (setupError) {
      setError(appLockErrorMessage(setupError, 'create'));
      setBusy(false);
    }
  };

  const handleDisableFace = async () => {
    if (busy) return;
    const config = loadAppLock();
    if (!config) {
      onDisabled();
      return;
    }
    setError(null);
    setBusy(true);
    const result = await unlockWithFaceId(config);
    if (result.ok) {
      clearAppLock();
      onDisabled();
      return;
    }
    setError(result.error ?? 'Face ID 验证未通过，可重试或使用 PIN 码关闭');
    setBusy(false);
  };

  const handleDisablePin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const config = loadAppLock();
    if (!config) {
      onDisabled();
      return;
    }
    setError(null);
    setBusy(true);
    const result = await verifyPin(disablePin, config);
    if (result.ok) {
      clearAppLock();
      onDisabled();
      return;
    }
    setError(result.error ?? 'PIN 码不正确');
    setDisablePin('');
    setBusy(false);
  };

  if (mode === 'setup') {
    return (
      <Modal
        title="开启人脸识别解锁"
        subtitle="先设置备用 PIN 码，再用 Face ID 验证启用"
        icon={<ScanFace size={20} />}
        onClose={onClose}
      >
        <form className="modal-form" onSubmit={handleSetup} noValidate>
          <div className="modal-body">
            <div className="field">
              <label className="field-label" htmlFor="app-lock-new-pin">
                备用 PIN 码
                <span className="field-required">必填</span>
              </label>
              <input
                id="app-lock-new-pin"
                className="input"
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="new-password"
                maxLength={PIN_MAX_LENGTH}
                placeholder={`${PIN_MAX_LENGTH - 2}–${PIN_MAX_LENGTH} 位数字`}
                value={pin}
                onChange={(event) => {
                  setPin(event.target.value.replace(/\D/g, '').slice(0, PIN_MAX_LENGTH));
                  if (error) setError(null);
                }}
                autoFocus
              />
              <p className="field-hint">Face ID 不方便时使用；连续输错 5 次需要等待 30 秒。</p>
            </div>

            <div className="field field-last">
              <label className="field-label" htmlFor="app-lock-confirm-pin">
                再次输入 PIN 码
              </label>
              <input
                id="app-lock-confirm-pin"
                className="input"
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="new-password"
                maxLength={PIN_MAX_LENGTH}
                placeholder="再输入一次确认"
                value={pinConfirm}
                onChange={(event) => {
                  setPinConfirm(event.target.value.replace(/\D/g, '').slice(0, PIN_MAX_LENGTH));
                  if (error) setError(null);
                }}
              />
            </div>

            {error ? (
              <p className="field-error" role="alert">
                {error}
              </p>
            ) : null}

            <div className="notice-box">
              <Info size={16} />
              <span>
                开启后会立即上锁并验证一次 Face ID。人脸锁是本机独立设置，不写入备份 JSON：换手机导入备份后数据完整可用，不会因为新手机没有通行密钥而无法使用，需要时在新手机重新开启即可。
              </span>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>
              取消
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              <ScanFace size={16} />
              {busy ? '正在等待 Face ID…' : '验证 Face ID 并开启'}
            </button>
          </div>
        </form>
      </Modal>
    );
  }

  return (
    <Modal
      title="关闭人脸识别解锁"
      subtitle="验证 Face ID 或备用 PIN 码后关闭"
      icon={<ShieldCheck size={20} />}
      size="sm"
      onClose={onClose}
    >
      <div className="modal-form">
        <div className="modal-body">
          <p className="app-lock-modal-desc">关闭后重新打开应用不再需要验证，你的财务数据不受影响。</p>

          {error ? (
            <p className="field-error" role="alert">
              {error}
            </p>
          ) : null}

          {faceIdAvailable ? (
            <button
              type="button"
              className="btn btn-primary app-lock-modal-face"
              onClick={() => {
                void handleDisableFace();
              }}
              disabled={busy}
            >
              <ScanFace size={17} />
              {busy ? '正在等待 Face ID…' : '使用 Face ID 验证并关闭'}
            </button>
          ) : null}

          {disablePinMode ? (
            <form className="app-lock-pin-form" onSubmit={handleDisablePin}>
              <label htmlFor="app-lock-disable-pin">备用 PIN 码</label>
              <div className="app-lock-pin-row">
                <input
                  id="app-lock-disable-pin"
                  className="input"
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="off"
                  maxLength={PIN_MAX_LENGTH}
                  placeholder="4–6 位数字"
                  value={disablePin}
                  onChange={(event) =>
                    setDisablePin(event.target.value.replace(/\D/g, '').slice(0, PIN_MAX_LENGTH))
                  }
                  autoFocus
                />
                <button
                  type="submit"
                  className="btn btn-secondary"
                  disabled={busy || disablePin.length < 4}
                >
                  {busy ? '验证中…' : '验证并关闭'}
                </button>
              </div>
            </form>
          ) : faceIdAvailable ? (
            <button
              type="button"
              className="link-btn app-lock-pin-toggle"
              onClick={() => {
                setDisablePinMode(true);
                setError(null);
              }}
              disabled={busy}
            >
              使用备用 PIN 码关闭
            </button>
          ) : null}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>
            取消
          </button>
        </div>
      </div>
    </Modal>
  );
}
