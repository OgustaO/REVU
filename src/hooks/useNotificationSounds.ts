// Notification sound hook using Web Audio API
// Generates different sounds for different notification types

type SoundType = 'upload' | 'replace' | 'comment' | 'reply' | 'resolve';

interface SoundConfig {
  frequency: number;
  duration: number;
  type: OscillatorType;
  volume: number;
  ramp?: 'up' | 'down';
}

const soundConfigs: Record<SoundType, SoundConfig[]> = {
  upload: [
    { frequency: 523.25, duration: 0.1, type: 'sine', volume: 0.3 }, // C5
    { frequency: 659.25, duration: 0.1, type: 'sine', volume: 0.3 }, // E5
    { frequency: 783.99, duration: 0.15, type: 'sine', volume: 0.3 }, // G5
  ],
  replace: [
    { frequency: 440, duration: 0.1, type: 'sine', volume: 0.3 }, // A4
    { frequency: 554.37, duration: 0.15, type: 'sine', volume: 0.3 }, // C#5
  ],
  comment: [
    { frequency: 587.33, duration: 0.12, type: 'sine', volume: 0.25 }, // D5
    { frequency: 698.46, duration: 0.12, type: 'sine', volume: 0.25 }, // F5
  ],
  reply: [
    { frequency: 392, duration: 0.1, type: 'sine', volume: 0.25 }, // G4
    { frequency: 493.88, duration: 0.1, type: 'sine', volume: 0.25 }, // B4
    { frequency: 587.33, duration: 0.12, type: 'sine', volume: 0.25 }, // D5
  ],
  resolve: [
    { frequency: 523.25, duration: 0.08, type: 'sine', volume: 0.3 }, // C5
    { frequency: 659.25, duration: 0.08, type: 'sine', volume: 0.3 }, // E5
    { frequency: 783.99, duration: 0.08, type: 'sine', volume: 0.3 }, // G5
    { frequency: 1046.50, duration: 0.2, type: 'sine', volume: 0.3 }, // C6
  ],
};

let audioContext: AudioContext | null = null;

const getAudioContext = (): AudioContext => {
  if (!audioContext) {
    audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  return audioContext;
};

const playTone = (
  ctx: AudioContext,
  frequency: number,
  duration: number,
  type: OscillatorType,
  volume: number,
  startTime: number
): void => {
  const oscillator = ctx.createOscillator();
  const gainNode = ctx.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, startTime);

  gainNode.gain.setValueAtTime(0, startTime);
  gainNode.gain.linearRampToValueAtTime(volume, startTime + 0.01);
  gainNode.gain.linearRampToValueAtTime(0, startTime + duration);

  oscillator.connect(gainNode);
  gainNode.connect(ctx.destination);

  oscillator.start(startTime);
  oscillator.stop(startTime + duration);
};

export const useNotificationSounds = () => {
  const playSound = (type: SoundType): void => {
    try {
      const ctx = getAudioContext();
      const config = soundConfigs[type];
      let currentTime = ctx.currentTime;

      config.forEach((tone) => {
        playTone(ctx, tone.frequency, tone.duration, tone.type, tone.volume, currentTime);
        currentTime += tone.duration * 0.8; // Slight overlap for smoother sound
      });
    } catch (error) {
      // Silently fail if audio is not supported
      console.warn('Audio playback not supported:', error);
    }
  };

  return {
    playUploadSound: () => playSound('upload'),
    playReplaceSound: () => playSound('replace'),
    playCommentSound: () => playSound('comment'),
    playReplySound: () => playSound('reply'),
    playResolveSound: () => playSound('resolve'),
  };
};
