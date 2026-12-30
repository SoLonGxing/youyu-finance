/**
 * 人脸识别应用锁（本机设置，不随备份导出 / 导入）
 *
 * - 身份验证使用 WebAuthn 平台验证器：iPhone 上弹出系统 Face ID / Touch ID 验证；
 *   私钥由 iPhone 安全硬件 / iCloud 钥匙串保管，网页拿不到人脸数据。
 * - 解锁密码（4–6 位数字）是必须设置的；Face ID 是可选的快捷方式，
 *   未开启或识别失败时都提示用密码解锁。密码使用 PBKDF2-SHA256（150000 次迭代 + 随机盐）散列保存。
 * - 配置只写入当前设备当前入口的 localStorage（APP_LOCK_STORAGE_KEY），
 *   不在 AppData 中，因此导出 JSON 备份不会包含锁设置；换手机导入备份后数据照常可用，
 *   新手机不会因为缺少通行密钥而被锁在门外，需要时在新手机重新开启即可。
 */

export const APP_LOCK_STORAGE_KEY = 'youyu-finance:lock:v1';
/** 切到后台超过该时长，回到前台时自动重新上锁 */
export const AUTO_LOCK_MS = 60_000;
export const PIN_MIN_LENGTH = 4;
export const PIN_MAX_LENGTH = 6;
export const PIN_MAX_ATTEMPTS = 5;
export const PIN_COOLDOWN_MS = 30_000;
const PIN_ITERATIONS = 150_000;

export interface AppLockConfig {
  version: 1;
  /** WebAuthn 凭证 id（base64url）；未开启 Face ID 时为空字符串 */
  credentialId: string;
  /** 平台验证器公钥（SPKI DER，base64url）；未开启 Face ID 时为空字符串 */
  publicKey: string;
  /** COSE 算法：-7 ES256 / -257 RS256；未开启 Face ID 时为 0 */
  alg: number;
  pinSalt: string;
  pinHash: string;
  pinIterations: number;
  pinFailed: number;
  pinLockUntil: number;
  createdAt: string;
}

export interface PasskeyData {
  credentialId: string;
  publicKey: string;
  alg: number;
}

export interface PinVerifyResult {
  ok: boolean;
  config: AppLockConfig;
  error?: string;
}

export interface FaceIdVerifyResult {
  ok: boolean;
  config: AppLockConfig;
  error?: string;
}

function bytesToB64url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64urlToBytes(value: string): Uint8Array {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

function toBufferSource(bytes: Uint8Array): BufferSource {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

async function sha256(data: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', toBufferSource(data)));
}

function concatBytes(...chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const result = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
}

/** 当前锁配置是否已开启 Face ID 凭证（密码锁可单独存在，Face ID 是可选的快捷方式） */
export function hasFaceIdCredential(config: AppLockConfig | null | undefined): boolean {
  return Boolean(config && config.credentialId && config.publicKey && config.alg !== 0);
}

function isConfig(value: unknown): value is AppLockConfig {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  return (
    item.version === 1 &&
    typeof item.credentialId === 'string' &&
    typeof item.publicKey === 'string' &&
    typeof item.alg === 'number' &&
    typeof item.pinSalt === 'string' &&
    typeof item.pinHash === 'string' &&
    typeof item.pinIterations === 'number' &&
    typeof item.pinFailed === 'number' &&
    typeof item.pinLockUntil === 'number' &&
    typeof item.createdAt === 'string'
  );
}

export function loadAppLock(): AppLockConfig | null {
  try {
    const raw = localStorage.getItem(APP_LOCK_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isConfig(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveAppLock(config: AppLockConfig): void {
  try {
    localStorage.setItem(APP_LOCK_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // 本地存储不可用时忽略（锁定流程本身会提示失败）
  }
}

export function clearAppLock(): void {
  try {
    localStorage.removeItem(APP_LOCK_STORAGE_KEY);
  } catch {
    // ignore
  }
}

/**
 * 是否是支持 Face ID 的 iPhone / iPad 环境。
 * 电脑（Windows / Mac 桌面浏览器等）返回 false：不显示开启入口，也绝不调用 Face ID / WebAuthn 弹窗。
 * iPadOS 13+ 默认发送桌面版 Macintosh UA，需结合触摸点判断。
 */
export function isFaceIdEnvironment(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const platform = navigator.platform || '';
  const touchPoints = navigator.maxTouchPoints ?? 0;
  return /iPhone|iPad|iPod/i.test(ua) || (platform === 'MacIntel' && touchPoints > 1);
}

export function isAppLockSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    isFaceIdEnvironment() &&
    window.isSecureContext &&
    typeof PublicKeyCredential !== 'undefined' &&
    typeof navigator.credentials?.create === 'function' &&
    typeof navigator.credentials?.get === 'function'
  );
}

export async function isPlatformAuthenticatorAvailable(): Promise<boolean> {
  if (!isAppLockSupported()) return false;
  try {
    const checker = (
      PublicKeyCredential as unknown as {
        isUserVerifyingPlatformAuthenticatorAvailable?: () => Promise<boolean>;
      }
    ).isUserVerifyingPlatformAuthenticatorAvailable;
    if (typeof checker !== 'function') return false;
    return await checker.call(PublicKeyCredential);
  } catch {
    return false;
  }
}

export function validatePassword(password: string): string | null {
  if (!new RegExp(`^\\d{${PIN_MIN_LENGTH},${PIN_MAX_LENGTH}}$`).test(password)) {
    return `密码需为 ${PIN_MIN_LENGTH}–${PIN_MAX_LENGTH} 位数字`;
  }
  return null;
}

async function derivePin(pin: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    toBufferSource(new TextEncoder().encode(pin)),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: toBufferSource(salt),
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );
  return new Uint8Array(bits);
}

export function appLockErrorMessage(error: unknown, action: 'create' | 'get'): string {
  const name =
    error && typeof error === 'object' && 'name' in error
      ? String((error as { name?: unknown }).name)
      : '';
  if (name === 'NotAllowedError') {
    return action === 'create'
      ? 'Face ID 验证已取消或超时，请重试'
      : 'Face ID 识别失败或已取消，请用密码解锁';
  }
  if (name === 'InvalidStateError') {
    return '该设备上已录入过通行密钥，请稍后重试或先关闭再重新开启';
  }
  if (name === 'SecurityError') {
    return '当前网址不满足人脸识别要求（需要 HTTPS）';
  }
  if (name === 'NotSupportedError') {
    return '当前设备或浏览器不支持人脸识别，请用密码解锁';
  }
  if (error instanceof Error && error.message) return error.message;
  return '人脸识别暂时不可用，请用密码解锁';
}

/** 注册本机人脸识别凭证（平台验证器），返回保存验证所需的公钥信息 */
export async function registerPlatformPasskey(): Promise<PasskeyData> {
  if (!isAppLockSupported()) {
    throw new Error('当前环境不支持人脸识别（需要 HTTPS 和较新的 iOS / 浏览器）');
  }
  const publicKey: PublicKeyCredentialCreationOptions = {
    challenge: toBufferSource(randomBytes(32)),
    rp: { name: '有余 · 个人理财小助手' },
    user: {
      id: toBufferSource(randomBytes(16)),
      name: 'youyu-local',
      displayName: '有余用户',
    },
    pubKeyCredParams: [
      { alg: -7, type: 'public-key' },
      { alg: -257, type: 'public-key' },
    ],
    timeout: 60_000,
    attestation: 'none',
    authenticatorSelection: {
      authenticatorAttachment: 'platform',
      residentKey: 'preferred',
      userVerification: 'required',
    },
  };
  const credential = (await navigator.credentials.create({ publicKey })) as PublicKeyCredential | null;
  if (!credential) throw new Error('人脸识别录入未完成，请重试');
  const response = credential.response as AuthenticatorAttestationResponse;
  const responseExtras = response as unknown as {
    getPublicKey?: () => ArrayBuffer | null;
    getPublicKeyAlgorithm?: () => number;
  };
  const spki =
    typeof responseExtras.getPublicKey === 'function' ? responseExtras.getPublicKey.call(response) : null;
  const alg =
    typeof responseExtras.getPublicKeyAlgorithm === 'function'
      ? responseExtras.getPublicKeyAlgorithm.call(response)
      : -7;
  if (!spki) {
    throw new Error('当前系统无法读取 Face ID 验证密钥，请升级 iOS 后重试');
  }
  return {
    credentialId: bytesToB64url(new Uint8Array(credential.rawId)),
    publicKey: bytesToB64url(new Uint8Array(spki)),
    alg,
  };
}

/** 开启密码锁：保存密码散列与配置（密码必须设置；Face ID 之后可单独开启）；不会写入 AppData / 备份 */
export async function enablePasswordLock(password: string): Promise<AppLockConfig> {
  const passwordProblem = validatePassword(password);
  if (passwordProblem) throw new Error(passwordProblem);
  const salt = randomBytes(16);
  const hash = await derivePin(password, salt, PIN_ITERATIONS);
  const config: AppLockConfig = {
    version: 1,
    credentialId: '',
    publicKey: '',
    alg: 0,
    pinSalt: bytesToB64url(salt),
    pinHash: bytesToB64url(hash),
    pinIterations: PIN_ITERATIONS,
    pinFailed: 0,
    pinLockUntil: 0,
    createdAt: new Date().toISOString(),
  };
  saveAppLock(config);
  return config;
}

/** 在已开启的密码锁上附加 / 更新 Face ID 凭证（密码仍是必须的备用方式） */
export function attachFaceIdCredential(config: AppLockConfig, passkey: PasskeyData): AppLockConfig {
  const next: AppLockConfig = {
    ...config,
    credentialId: passkey.credentialId,
    publicKey: passkey.publicKey,
    alg: passkey.alg,
    pinFailed: 0,
    pinLockUntil: 0,
  };
  saveAppLock(next);
  return next;
}

/** 关闭 Face ID 快捷解锁，保留密码锁 */
export function removeFaceIdCredential(config: AppLockConfig): AppLockConfig {
  const next: AppLockConfig = { ...config, credentialId: '', publicKey: '', alg: 0 };
  saveAppLock(next);
  return next;
}

export function resetPinFailures(config: AppLockConfig): AppLockConfig {
  if (config.pinFailed === 0 && config.pinLockUntil === 0) return config;
  const next: AppLockConfig = { ...config, pinFailed: 0, pinLockUntil: 0 };
  saveAppLock(next);
  return next;
}

/** 校验解锁密码；连续输错 5 次冷却 30 秒 */
export async function verifyPassword(password: string, config: AppLockConfig): Promise<PinVerifyResult> {
  const now = Date.now();
  if (config.pinLockUntil > now) {
    const seconds = Math.max(1, Math.ceil((config.pinLockUntil - now) / 1000));
    return { ok: false, config, error: `尝试次数过多，请 ${seconds} 秒后再试` };
  }
  const passwordProblem = validatePassword(password);
  if (passwordProblem) return { ok: false, config, error: passwordProblem };
  const hash = await derivePin(password, b64urlToBytes(config.pinSalt), config.pinIterations);
  const expected = b64urlToBytes(config.pinHash);
  if (timingSafeEqual(hash, expected)) {
    const next = resetPinFailures(config);
    return { ok: true, config: next };
  }
  const failed = config.pinFailed + 1;
  let next: AppLockConfig;
  let error: string;
  if (failed >= PIN_MAX_ATTEMPTS) {
    next = { ...config, pinFailed: 0, pinLockUntil: now + PIN_COOLDOWN_MS };
    error = `密码连续输错 ${PIN_MAX_ATTEMPTS} 次，请 ${Math.ceil(PIN_COOLDOWN_MS / 1000)} 秒后再试`;
  } else {
    next = { ...config, pinFailed: failed };
    error = `密码不正确，还可以尝试 ${PIN_MAX_ATTEMPTS - failed} 次`;
  }
  saveAppLock(next);
  return { ok: false, config: next, error };
}

/** ECDSA 签名从 ASN.1 DER 转为 WebCrypto 需要的 r||s（64 字节） */
function derEcdsaToRaw(der: Uint8Array): Uint8Array {
  if (der.length < 8 || der[0] !== 0x30) throw new Error('无效的签名');
  let offset = 1;
  const seqLen = der[offset++];
  if (seqLen & 0x80) {
    const count = seqLen & 0x7f;
    if (count === 0 || count > 2 || offset + count > der.length) throw new Error('无效的签名长度');
    offset += count;
  }
  const readInteger = (): Uint8Array => {
    if (offset >= der.length || der[offset++] !== 0x02) throw new Error('无效的签名整数');
    if (offset >= der.length) throw new Error('无效的签名整数');
    let len = der[offset++];
    if (len & 0x80) {
      const count = len & 0x7f;
      if (count === 0 || count > 2 || offset + count > der.length) throw new Error('无效的签名整数长度');
      let value = 0;
      for (let i = 0; i < count; i += 1) value = (value << 8) | der[offset++];
      len = value;
    }
    if (len <= 0 || offset + len > der.length) throw new Error('无效的签名整数长度');
    const bytes = der.slice(offset, offset + len);
    offset += len;
    return bytes;
  };
  const r = readInteger();
  const s = readInteger();
  const out = new Uint8Array(64);
  const place = (src: Uint8Array, destOffset: number) => {
    let start = 0;
    while (start < src.length - 1 && src[start] === 0) start += 1;
    const significant = src.slice(start);
    if (significant.length > 32) throw new Error('无效的签名整数');
    out.set(significant, destOffset + 32 - significant.length);
  };
  place(r, 0);
  place(s, 32);
  return out;
}

async function verifyAssertion(
  assertion: PublicKeyCredential,
  challenge: Uint8Array,
  config: AppLockConfig,
): Promise<boolean> {
  const response = assertion.response as AuthenticatorAssertionResponse;
  const clientDataBytes = new Uint8Array(response.clientDataJSON);
  let clientData: { type?: string; challenge?: string; origin?: string; crossOrigin?: boolean };
  try {
    clientData = JSON.parse(new TextDecoder().decode(clientDataBytes)) as typeof clientData;
  } catch {
    return false;
  }
  if (
    clientData.type !== 'webauthn.get' ||
    clientData.challenge !== bytesToB64url(challenge) ||
    clientData.origin !== window.location.origin ||
    clientData.crossOrigin === true
  ) {
    return false;
  }
  const authData = new Uint8Array(response.authenticatorData);
  if (authData.length < 37) return false;
  const expectedRpIdHash = await sha256(new TextEncoder().encode(window.location.hostname));
  if (!timingSafeEqual(authData.slice(0, 32), expectedRpIdHash)) return false;
  const flags = authData[32];
  // 必须同时满足 User Present (0x01) 与 User Verified (0x04，Face ID / 生物识别)
  if ((flags & 0x01) === 0 || (flags & 0x04) === 0) return false;

  const signed = concatBytes(authData, await sha256(clientDataBytes));
  let importParams: AlgorithmIdentifier | EcKeyImportParams | RsaHashedImportParams;
  let verifyParams: AlgorithmIdentifier | EcdsaParams | RsaPssParams;
  let signature: Uint8Array;
  if (config.alg === -7) {
    importParams = { name: 'ECDSA', namedCurve: 'P-256' };
    verifyParams = { name: 'ECDSA', hash: { name: 'SHA-256' } };
    try {
      signature = derEcdsaToRaw(new Uint8Array(response.signature));
    } catch {
      return false;
    }
  } else if (config.alg === -257) {
    importParams = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
    verifyParams = { name: 'RSASSA-PKCS1-v1_5' };
    signature = new Uint8Array(response.signature);
  } else {
    return false;
  }

  try {
    const key = await crypto.subtle.importKey(
      'spki',
      toBufferSource(b64urlToBytes(config.publicKey)),
      importParams,
      false,
      ['verify'],
    );
    return await crypto.subtle.verify(
      verifyParams,
      key,
      toBufferSource(signature),
      toBufferSource(signed),
    );
  } catch {
    return false;
  }
}

/** 调起系统 Face ID 验证并校验签名 */
export async function unlockWithFaceId(config: AppLockConfig): Promise<FaceIdVerifyResult> {
  if (!hasFaceIdCredential(config)) {
    return { ok: false, config, error: '未开启 Face ID，请用密码解锁' };
  }
  // 非 iPhone / iPad（电脑）不调用 Face ID，直接提示用密码解锁
  if (!isFaceIdEnvironment()) {
    return { ok: false, config, error: '当前是电脑环境，不调用 Face ID，请用密码解锁' };
  }
  if (!isAppLockSupported()) {
    return { ok: false, config, error: '当前环境不支持人脸识别，请用密码解锁' };
  }
  const challenge = randomBytes(32);
  try {
    const assertion = (await navigator.credentials.get({
      publicKey: {
        challenge: toBufferSource(challenge),
        allowCredentials: [
          {
            id: toBufferSource(b64urlToBytes(config.credentialId)),
            type: 'public-key',
            transports: ['internal'],
          },
        ],
        timeout: 60_000,
        userVerification: 'required',
      },
    })) as PublicKeyCredential | null;
    if (!assertion) {
      return { ok: false, config, error: 'Face ID 识别失败，请用密码解锁' };
    }
    const valid = await verifyAssertion(assertion, challenge, config);
    if (!valid) {
      return { ok: false, config, error: 'Face ID 识别失败，请用密码解锁' };
    }
    return { ok: true, config: resetPinFailures(config) };
  } catch (error) {
    return { ok: false, config, error: appLockErrorMessage(error, 'get') };
  }
}
