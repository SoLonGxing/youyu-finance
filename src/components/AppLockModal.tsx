import { useState } from 'react';
import type { FormEvent } from 'react';
import { Info, ScanFace, ShieldCheck } from 'lucide-react';
import { Modal } from './Modal';
import {
  PIN_MAX_LENGTH,
  appLockErrorMessage,
  attachFaceIdCredential,
  clearAppLock,
  enablePasswordLock,
  hasFaceIdCredential,
  isAppLockSupported,
  isPlatformAuthenticatorAvailable,
  loadAppLock,
  registerPlatformPasskey,
  unlockWithFaceId,
  validatePassword,
  verifyPassword,
} from '../lib/appLock';
import type { AppLockConfig } from '../lib/appLock';

export type AppLockModalMode = 'password-setup' | 'faceid-setup' | 'disable';

/** 开启密码锁 / 开启 Face ID / 关闭应用锁 的弹窗；锁配置只保存在本机，不进备份 JSON */
export function AppLockModal({
  mode,
  onClose,
  onEnabled,
  onFaceIdEnabled,
  onDisabled,
}: {
  mode: AppLockModalMode;
  onClose: () => void;
  onEnabled: (config: AppLockConfig) => void;
  onFaceIdEnabled: (config: AppLockConfig) => void;
  onDisabled: () => void;
}) {
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [disablePasswordMode, setDisablePasswordMode] = useState(false);
  const [disablePassword, setDisablePassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const disableConfig = mode === 'disable' ? loadAppLock() : null;
  const disableFaceIdAvailable =
    Boolean(disableConfig && hasFaceIdCredential(disableConfig)) && isAppLockSupported();
  const showDisablePasswordForm = disablePasswordMode || !disableFaceIdAvailable;

  const handlePasswordSetup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setError(null);
    const passwordProblem = validatePassword(password);
    if (passwordProblem) {
      setError(passwordProblem);
      return;
    }
    if (password !== passwordConfirm) {
      setError('两次输入的密码不一致');
      return;
    }
    setBusy(true);
    try {
      const config = await enablePasswordLock(password);
      onEnabled(config);
    } catch (setupError) {
      setError(setupError instanceof Error ? setupError.message : '开启失败，请重试');
      setBusy(false);
    }
  };

  const handleFaceIdSetup = async () => {
    if (busy) return;
    const config = loadAppLock();
    if (!config) {
      setError('请先开启应用锁密码，再开启 Face ID 解锁');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const available = await isPlatformAuthenticatorAvailable();
      if (!available) {
        setError('当前设备没有可用的 Face ID / 触控 ID，无法开启 Face ID 解锁');
        setBusy(false);
        return;
      }
      const passkey = await registerPlatformPasskey();
      const next = attachFaceIdCredential(config, passkey);
      onFaceIdEnabled(next);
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
    setError(result.error ?? 'Face ID 识别失败，请用密码关闭');
    setDisablePasswordMode(true);
    setBusy(false);
  };

  const handleDisablePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const config = loadAppLock();
    if (!config) {
      onDisabled();
      return;
    }
    setError(null);
    setBusy(true);
    const result = await verifyPassword(disablePassword, config);
    if (result.ok) {
      clearAppLock();
      onDisabled();
      return;
    }
    setError(result.error ?? '密码不正确');
    setDisablePassword('');
    setBusy(false);
  };

  if (mode === 'password-setup') {
    return (
      <Modal
        title="开启应用锁"
        subtitle="设置解锁密码（必填）；iPhone / iPad 可再开启 Face ID"
        icon={<ShieldCheck size={20} />}
        onClose={onClose}
      >
        <form className="modal-form" onSubmit={handlePasswordSetup} noValidate>
          <div className="modal-body">
            <div className="field">
              <label className="field-label" htmlFor="app-lock-new-password">
                解锁密码
                <span className="field-required">必填</span>
              </label>
              <input
                id="app-lock-new-password"
                className="input"
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="new-password"
                maxLength={PIN_MAX_LENGTH}
                placeholder={`${PIN_MAX_LENGTH - 2}–${PIN_MAX_LENGTH} 位数字`}
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value.replace(/\D/g, '').slice(0, PIN_MAX_LENGTH));
                  if (error) setError(null);
                }}
                autoFocus
              />
              <p className="field-hint">
                未开启 Face ID 或 Face ID 识别失败时，都用这个密码解锁；连续输错 5 次需要等待 30 秒。
              </p>
            </div>

            <div className="field field-last">
              <label className="field-label" htmlFor="app-lock-confirm-password">
                再次输入密码
              </label>
              <input
                id="app-lock-confirm-password"
                className="input"
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="new-password"
                maxLength={PIN_MAX_LENGTH}
                placeholder="再输入一次确认"
                value={passwordConfirm}
                onChange={(event) => {
                  setPasswordConfirm(event.target.value.replace(/\D/g, '').slice(0, PIN_MAX_LENGTH));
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
                开启后会立即上锁并输入一次密码验证。密码锁是本机独立设置，不写入备份 JSON：换手机导入备份后数据完整可用、不会因为锁配置而无法使用，需要时在新手机重新开启即可。
              </span>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>
              取消
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? '正在开启…' : '开启应用锁'}
            </button>
          </div>
        </form>
      </Modal>
    );
  }

  if (mode === 'faceid-setup') {
    return (
      <Modal
        title="开启 Face ID 解锁"
        subtitle="已设置解锁密码，Face ID 是可选的快捷方式"
        icon={<ScanFace size={20} />}
        onClose={onClose}
      >
        <div className="modal-form">
          <div className="modal-body">
            <p className="app-lock-modal-desc">
              开启后在 iPhone / iPad 上打开应用会优先使用 Face ID；如果 Face ID 识别失败、被取消或未开启，会提示用密码解锁。电脑环境不会调用 Face ID。
            </p>

            {error ? (
              <p className="field-error" role="alert">
                {error}
              </p>
            ) : null}

            <button
              type="button"
              className="btn btn-primary app-lock-modal-face"
              onClick={() => {
                void handleFaceIdSetup();
              }}
              disabled={busy}
            >
              <ScanFace size={17} />
              {busy ? '正在等待 Face ID…' : '验证 Face ID 并开启'}
            </button>

            <div className="notice-box">
              <Info size={16} />
              <span>人脸数据只由 iOS 系统验证，不会离开手机；Face ID 设置同样只保存在本机，不写入备份 JSON。</span>
            </div>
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

  return (
    <Modal
      title="关闭应用锁"
      subtitle="关闭后不再需要密码或 Face ID；验证身份后关闭"
      icon={<ShieldCheck size={20} />}
      size="sm"
      onClose={onClose}
    >
      <div className="modal-form">
        <div className="modal-body">
          <p className="app-lock-modal-desc">
            关闭后重新打开应用不再需要验证，你的财务数据不受影响；Face ID 解锁也会一并关闭。
          </p>

          {error ? (
            <p className="field-error" role="alert">
              {error}
            </p>
          ) : null}

          {disableFaceIdAvailable ? (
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

          {showDisablePasswordForm ? (
            <form className="app-lock-pin-form" onSubmit={handleDisablePassword}>
              <label htmlFor="app-lock-disable-password">解锁密码</label>
              <div className="app-lock-pin-row">
                <input
                  id="app-lock-disable-password"
                  className="input"
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="off"
                  maxLength={PIN_MAX_LENGTH}
                  placeholder="4–6 位数字"
                  value={disablePassword}
                  onChange={(event) =>
                    setDisablePassword(event.target.value.replace(/\D/g, '').slice(0, PIN_MAX_LENGTH))
                  }
                  autoFocus
                />
                <button
                  type="submit"
                  className="btn btn-secondary"
                  disabled={busy || disablePassword.length < 4}
                >
                  {busy ? '验证中…' : '验证并关闭'}
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              className="link-btn app-lock-pin-toggle"
              onClick={() => {
                setDisablePasswordMode(true);
                setError(null);
              }}
              disabled={busy}
            >
              使用密码关闭
            </button>
          )}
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
