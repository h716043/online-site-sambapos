let globalAudioCtx: AudioContext | null = null;

/**
 * Initializes or resumes the Web Audio context. Must be called inside a user interaction handler (like button click).
 */
export function initAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return null;
    
    if (!globalAudioCtx) {
      globalAudioCtx = new AudioContextClass();
    }
    
    if (globalAudioCtx.state === 'suspended') {
      globalAudioCtx.resume().catch(err => console.warn('Could not resume AudioContext:', err));
    }
    return globalAudioCtx;
  } catch (err) {
    console.warn('AudioContext initialization failed:', err);
    return null;
  }
}

/**
 * Synthesizes and plays a clean chime notification using the Web Audio API.
 * This is 100% offline-compatible and requires no static asset files.
 */
export function playChime(type: 'new-order' | 'success' | 'click' | 'alert') {
  if (typeof window === 'undefined') return;
  
  const ctx = initAudioContext();
  if (!ctx) return;
  
  try {
    const now = ctx.currentTime;
    
    if (type === 'new-order') {
      // High-low-high triple chime (Alert for new orders)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(587.33, now); // D5
      osc1.frequency.setValueAtTime(880.00, now + 0.15); // A5
      osc1.frequency.setValueAtTime(1174.66, now + 0.30); // D6
      
      gain1.gain.setValueAtTime(0, now);
      gain1.gain.linearRampToValueAtTime(0.25, now + 0.05);
      gain1.gain.setValueAtTime(0.25, now + 0.30);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
      
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      
      osc1.start(now);
      osc1.stop(now + 0.9);
      
    } else if (type === 'success') {
      // High-pitched quick double beep (Delivered confirmation)
      [0, 0.12].forEach((delay) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1046.50, now + delay); // C6
        
        gain.gain.setValueAtTime(0, now + delay);
        gain.gain.linearRampToValueAtTime(0.18, now + delay + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.12);
        
        osc.connect(gain);
        gain.connect(ctx.destination);
        
        osc.start(now + delay);
        osc.stop(now + delay + 0.15);
      });
      
    } else if (type === 'alert') {
      // Low siren warning chime (Alerts/errors)
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(392.00, now); // G4
      osc.frequency.linearRampToValueAtTime(311.13, now + 0.25); // Eb4
      osc.frequency.linearRampToValueAtTime(392.00, now + 0.5); // G4
      
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.start(now);
      osc.stop(now + 0.6);
      
    } else if (type === 'click') {
      // Soft, quick click feedback
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(600, now);
      
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.1, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.start(now);
      osc.stop(now + 0.06);
    }
  } catch (err) {
    console.warn('Web Audio playback failed:', err);
  }
}

/**
 * Triggers native haptic vibration if supported by the browser and hardware.
 * @param pattern Duration in ms, or array of active/inactive intervals (e.g. [100, 50, 100])
 */
export function triggerVibrate(pattern: number | number[]) {
  if (typeof window !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(pattern);
    } catch (err) {
      console.warn('Vibration rejected by device:', err);
    }
  }
}
