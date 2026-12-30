import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ScanFace, ShieldCheck } from 'lucide-react';
import { LogoMark } from './Logo';
import {
  PIN_MAX_LENGTH,
  hasFaceIdCredential,
  isAppLockSupported,
  unlockWithFaceId,
  verifyPassword,
} from '../lib/appLock';
import type { AppLockConfig } from '../lib/appLock';

/**
 * 应用锁全屏界面：未解锁前只渲染这张卡片，不渲染主界面和任何金额数据。
 * 密码是必须的解锁方式；Face ID 是可选的快捷方式（仅 iPhone / iPad）。
 * 未开启 Face ID 或识别失败时，直接提示用密码解锁。
 */
export function AppLockScreen({
  config: initialConfig,
  onUnlocked,
}: {
  config: AppLockConfig;
  onUnlocked: (config: AppLockConfig) => void;
}) {
  const [config, setConfig] = useState(initialConfig);
  const faceIdAvailable = hasFaceIdCredential(config) && isAppLockSupported();
  const faceIdConfiguredButUnavailable = hasFaceIdCredential(config) && !isAppLockSupported();
  const [faceBusy, setFaceBusy] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(!faceIdAvailable);
  const [password, setPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const autoFaceAttempted = useRef(false);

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
    // Face ID 识别失败 / 取消：提示并自动展开密码输入
    setError(result.error ?? 'Face ID 识别失败，请用密码解锁');
    setPasswordOpen(true);
    setPassword('');
    setFaceBusy(false);
  };

  // 已开启 Face ID 时，锁屏出现后自动调起系统 Face ID，无需用户再点一下按钮。
  // 只自动尝试一次；取消 / 失败后保留按钮供手动重试，并自动展开密码输入。
  useEffect(() => {
    if (!faceIdAvailable || autoFaceAttempted.current) return;
    autoFaceAttempted.current = true;
    void handleFaceUnlock();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [faceIdAvailable]);

  const handlePasswordUnlock = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (passwordBusy) return;
    setError(null);
    setPasswordBusy(true);
    const result = await verifyPassword(password, config);
    setConfig(result.config);
    if (result.ok) {
      onUnlocked(result.config);
      return;
    }
    setError(result.error ?? '密码不正确');
    setPassword('');
    setPasswordBusy(false);
  };

  return (
    <div className="app-lock-screen" role="dialog" aria-modal="true" aria-label="有余已锁定">
      <div className="app-lock-card">
        <div className="app-lock-logo" aria-hidden="true">
          <LogoMark size={56} />
        </div>
        <p className="app-lock-kicker">有余 · 个人理财小助手</p>
        <h1>应用已锁定</h1>
        <p className="app-lock-desc">
          {faceIdAvailable ? '请验证身份，再查看你的资产与计划' : '请输入密码，再查看你的资产与计划'}
        </p>

        {error ? (
          <p className="app-lock-error" role="alert">
            {error}
          </p>
        ) : null}

        {faceIdAvailable ? (
          <>
            <button
              type="button"
              className="btn btn-primary app-lock-face-btn"
              onClick={() => {
                void handleFaceUnlock();
              }}
              disabled={faceBusy || passwordBusy}
            >
              <ScanFace size={19} />
              {faceBusy ? '正在等待 Face ID…' : '使用 Face ID 解锁'}
            </button>

            {!passwordOpen ? (
              <button
                type="button"
                className="link-btn app-lock-pin-toggle"
                onClick={() => {
                  setPasswordOpen(true);
                  setError(null);
                }}
                disabled={faceBusy}
              >
                使用密码解锁
              </button>
            ) : null}
          </>
        ) : null}

        {faceIdConfiguredButUnavailable ? (
          <p className="app-lock-unavailable">当前设备不支持 Face ID 或处于电脑环境，不调用 Face ID，请用密码解锁。</p>
        ) : null}

        {passwordOpen ? (
          <form className="app-lock-pin-form" onSubmit={handlePasswordUnlock}>
            <label htmlFor="app-lock-password">解锁密码</label>
            <div className="app-lock-pin-row">
              <input
                id="app-lock-password"
                className="input"
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                maxLength={PIN_MAX_LENGTH}
                placeholder="4–6 位数字"
                value={password}
                onChange={(event) =>
                  setPassword(event.target.value.replace(/\D/g, '').slice(0, PIN_MAX_LENGTH))
                }
                autoFocus
              />
              <button
                type="submit"
                className="btn btn-primary"
                disabled={passwordBusy || faceBusy || password.length < 4}
              >
                {passwordBusy ? '验证中…' : '解锁'}
              </button>
            </div>
          </form>
        ) : null}

        <p className="app-lock-note">
          <ShieldCheck size={14} />
          <span>
            {faceIdAvailable
              ? 'Face ID 由 iOS 系统验证，人脸数据不会离开你的手机；识别失败或未开启时可用密码解锁；切到后台超过 1 分钟会自动重新上锁。'
              : '密码只保存在本机，不会上传；切到后台超过 1 分钟或重新打开应用会自动上锁。'}
          </span>
        </p>
      </div>
    </div>
  );
}
