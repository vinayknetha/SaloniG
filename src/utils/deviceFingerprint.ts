/**
 * Device Fingerprinting Utility
 * Generates a unique fingerprint for the device/browser using native APIs
 */

interface FingerprintComponents {
  screen: string;
  timezone: string;
  language: string;
  platform: string;
  hardwareConcurrency: number;
  canvas: string;
  webgl: string;
  audio: string;
}

/**
 * Generate a SHA-256 hash from a string
 */
async function sha256(message: string): Promise<string> {
  const msgBuffer = new TextEncoder().encode(message);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Get screen-related fingerprint data
 */
function getScreenFingerprint(): string {
  const { width, height, colorDepth, pixelDepth } = window.screen;
  const devicePixelRatio = window.devicePixelRatio || 1;
  return `${width}x${height}x${colorDepth}x${pixelDepth}x${devicePixelRatio}`;
}

/**
 * Get canvas fingerprint
 */
function getCanvasFingerprint(): string {
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return 'no-canvas';

    canvas.width = 200;
    canvas.height = 50;

    // Draw text with various styles
    ctx.textBaseline = 'top';
    ctx.font = "14px 'Arial'";
    ctx.fillStyle = '#f60';
    ctx.fillRect(125, 1, 62, 20);
    ctx.fillStyle = '#069';
    ctx.fillText('SalonMate', 2, 15);
    ctx.fillStyle = 'rgba(102, 204, 0, 0.7)';
    ctx.fillText('Fingerprint', 4, 17);

    // Add some shapes
    ctx.beginPath();
    ctx.arc(50, 25, 10, 0, Math.PI * 2);
    ctx.fill();

    return canvas.toDataURL();
  } catch {
    return 'canvas-error';
  }
}

/**
 * Get WebGL fingerprint
 */
function getWebGLFingerprint(): string {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (!gl) return 'no-webgl';

    const webGl = gl as WebGLRenderingContext;
    const debugInfo = webGl.getExtension('WEBGL_debug_renderer_info');

    if (debugInfo) {
      const vendor = webGl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL);
      const renderer = webGl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
      return `${vendor}~${renderer}`;
    }

    return 'webgl-no-debug';
  } catch {
    return 'webgl-error';
  }
}

/**
 * Get audio context fingerprint
 */
function getAudioFingerprint(): Promise<string> {
  return new Promise((resolve) => {
    try {
      const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContext) {
        resolve('no-audio');
        return;
      }

      const context = new AudioContext();
      const oscillator = context.createOscillator();
      const analyser = context.createAnalyser();
      const gainNode = context.createGain();
      const scriptProcessor = context.createScriptProcessor(4096, 1, 1);

      gainNode.gain.value = 0; // Mute the output
      oscillator.type = 'triangle';
      oscillator.frequency.setValueAtTime(10000, context.currentTime);

      oscillator.connect(analyser);
      analyser.connect(scriptProcessor);
      scriptProcessor.connect(gainNode);
      gainNode.connect(context.destination);

      oscillator.start(0);

      let fingerprint = '';
      scriptProcessor.onaudioprocess = (event) => {
        const data = event.inputBuffer.getChannelData(0);
        fingerprint = data.slice(0, 100).reduce((acc, val) => acc + Math.abs(val), 0).toString();

        oscillator.stop();
        scriptProcessor.disconnect();
        context.close();
        resolve(fingerprint || 'audio-processed');
      };

      // Timeout fallback
      setTimeout(() => {
        if (!fingerprint) {
          try {
            oscillator.stop();
            scriptProcessor.disconnect();
            context.close();
          } catch {}
          resolve('audio-timeout');
        }
      }, 500);
    } catch {
      resolve('audio-error');
    }
  });
}

/**
 * Collect all fingerprint components
 */
async function collectComponents(): Promise<FingerprintComponents> {
  const [audioFingerprint] = await Promise.all([
    getAudioFingerprint()
  ]);

  return {
    screen: getScreenFingerprint(),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || String(new Date().getTimezoneOffset()),
    language: navigator.language || (navigator as any).userLanguage || 'unknown',
    platform: navigator.platform || 'unknown',
    hardwareConcurrency: navigator.hardwareConcurrency || 0,
    canvas: getCanvasFingerprint(),
    webgl: getWebGLFingerprint(),
    audio: audioFingerprint
  };
}

/**
 * Generate a device fingerprint hash
 * Returns a 64-character hexadecimal string (SHA-256)
 */
export async function generateDeviceFingerprint(): Promise<string> {
  const components = await collectComponents();
  const fingerprintString = JSON.stringify(components);
  return sha256(fingerprintString);
}

/**
 * Get device information for display purposes
 */
export function getDeviceInfo(): { deviceName: string; browserFamily: string; osFamily: string } {
  const userAgent = navigator.userAgent;

  // Detect browser
  let browserFamily = 'Unknown Browser';
  if (userAgent.includes('Firefox')) browserFamily = 'Firefox';
  else if (userAgent.includes('Edg/')) browserFamily = 'Edge';
  else if (userAgent.includes('Chrome')) browserFamily = 'Chrome';
  else if (userAgent.includes('Safari')) browserFamily = 'Safari';
  else if (userAgent.includes('Opera') || userAgent.includes('OPR')) browserFamily = 'Opera';

  // Detect OS
  let osFamily = 'Unknown OS';
  if (userAgent.includes('Windows')) osFamily = 'Windows';
  else if (userAgent.includes('Mac')) osFamily = 'macOS';
  else if (userAgent.includes('Linux')) osFamily = 'Linux';
  else if (userAgent.includes('Android')) osFamily = 'Android';
  else if (userAgent.includes('iOS') || userAgent.includes('iPhone') || userAgent.includes('iPad')) osFamily = 'iOS';

  // Generate device name
  const deviceName = `${browserFamily} on ${osFamily}`;

  return { deviceName, browserFamily, osFamily };
}

// Cache the fingerprint to avoid recalculating
let cachedFingerprint: string | null = null;

/**
 * Get or generate device fingerprint (cached)
 */
export async function getDeviceFingerprint(): Promise<string> {
  if (cachedFingerprint) {
    return cachedFingerprint;
  }
  cachedFingerprint = await generateDeviceFingerprint();
  return cachedFingerprint;
}

/**
 * Clear cached fingerprint (for testing)
 */
export function clearFingerprintCache(): void {
  cachedFingerprint = null;
}
