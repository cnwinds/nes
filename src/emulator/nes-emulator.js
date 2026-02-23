const NES_WIDTH = 256;
const NES_HEIGHT = 240;
const FRAME_MS = 1000 / 60;

export class NesEmulator {
  constructor({ canvas, onStatus }) {
    if (!canvas) {
      throw new Error('Canvas is required for NesEmulator.');
    }

    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.imageData = this.ctx.createImageData(NES_WIDTH, NES_HEIGHT);

    this.onStatus = typeof onStatus === 'function' ? onStatus : () => {};

    this.audioContext = null;
    this.scriptNode = null;
    this.gainNode = null;
    this.leftSamples = [];
    this.rightSamples = [];
    this.isMuted = false;

    this.rafId = null;
    this.running = false;
    this.paused = false;
    this.lastTimestamp = 0;

    this.keyboardBound = false;
    this.keyMap = new Map();
    this.frameLoop = this.frameLoop.bind(this);

    this.nes = this.createNesCore();
  }

  createNesCore() {
    const jsnes = window.jsnes;
    if (!jsnes || !jsnes.NES || !jsnes.Controller) {
      throw new Error('jsnes is not loaded.');
    }

    return new jsnes.NES({
      onFrame: (frameBuffer) => {
        const data = this.imageData.data;
        for (let i = 0; i < frameBuffer.length; i += 1) {
          const pixel = frameBuffer[i];
          const offset = i * 4;
          data[offset] = pixel & 0xff;
          data[offset + 1] = (pixel >> 8) & 0xff;
          data[offset + 2] = (pixel >> 16) & 0xff;
          data[offset + 3] = 0xff;
        }
        this.ctx.putImageData(this.imageData, 0, 0);
      },
      onAudioSample: (left, right) => {
        this.leftSamples.push(left);
        this.rightSamples.push(right);
      },
    });
  }

  setupAudio() {
    if (this.audioContext) {
      return;
    }

    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) {
      this.onStatus('当前浏览器不支持 Web Audio。');
      return;
    }

    this.audioContext = new AudioContext();
    this.gainNode = this.audioContext.createGain();
    this.gainNode.gain.value = this.isMuted ? 0 : 1;

    const bufferSize = 2048;
    this.scriptNode = this.audioContext.createScriptProcessor(bufferSize, 0, 2);
    this.scriptNode.onaudioprocess = (event) => {
      const outL = event.outputBuffer.getChannelData(0);
      const outR = event.outputBuffer.getChannelData(1);

      for (let i = 0; i < bufferSize; i += 1) {
        outL[i] = this.leftSamples.length ? this.leftSamples.shift() : 0;
        outR[i] = this.rightSamples.length ? this.rightSamples.shift() : 0;
      }
    };

    this.scriptNode.connect(this.gainNode);
    this.gainNode.connect(this.audioContext.destination);
  }

  bindKeyboard() {
    if (this.keyboardBound) {
      return;
    }

    const { Controller } = window.jsnes;
    this.keyMap.set('ArrowUp', Controller.BUTTON_UP);
    this.keyMap.set('ArrowDown', Controller.BUTTON_DOWN);
    this.keyMap.set('ArrowLeft', Controller.BUTTON_LEFT);
    this.keyMap.set('ArrowRight', Controller.BUTTON_RIGHT);
    this.keyMap.set('KeyZ', Controller.BUTTON_A);
    this.keyMap.set('KeyX', Controller.BUTTON_B);
    this.keyMap.set('Enter', Controller.BUTTON_START);
    this.keyMap.set('ShiftLeft', Controller.BUTTON_SELECT);
    this.keyMap.set('ShiftRight', Controller.BUTTON_SELECT);

    this.handleKeyDown = (event) => {
      const button = this.keyMap.get(event.code);
      if (button === undefined) {
        return;
      }
      event.preventDefault();
      this.nes.buttonDown(1, button);
    };

    this.handleKeyUp = (event) => {
      const button = this.keyMap.get(event.code);
      if (button === undefined) {
        return;
      }
      event.preventDefault();
      this.nes.buttonUp(1, button);
    };

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.keyboardBound = true;
  }

  unbindKeyboard() {
    if (!this.keyboardBound) {
      return;
    }
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.keyboardBound = false;
  }

  async start(romPath) {
    this.setupAudio();
    this.bindKeyboard();

    if (this.audioContext?.state === 'suspended') {
      await this.audioContext.resume();
    }

    this.onStatus('加载 ROM 中...');

    const romData = await this.fetchRomAsBinaryString(romPath);
    this.nes.loadROM(romData);

    this.leftSamples.length = 0;
    this.rightSamples.length = 0;

    if (this.rafId) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    this.running = true;
    this.paused = false;
    this.lastTimestamp = 0;

    this.rafId = window.requestAnimationFrame(this.frameLoop);
    this.onStatus('运行中');
  }

  frameLoop(ts) {
    if (!this.running || this.paused) {
      return;
    }

    if (!this.lastTimestamp) {
      this.lastTimestamp = ts;
    }

    let delta = ts - this.lastTimestamp;
    while (delta >= FRAME_MS) {
      this.nes.frame();
      this.lastTimestamp += FRAME_MS;
      delta -= FRAME_MS;
    }

    this.rafId = window.requestAnimationFrame(this.frameLoop);
  }

  pause() {
    if (!this.running || this.paused) {
      return;
    }
    this.paused = true;
    if (this.rafId) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.onStatus('已暂停');
  }

  resume() {
    if (!this.running || !this.paused) {
      return;
    }
    this.paused = false;
    this.lastTimestamp = 0;
    this.rafId = window.requestAnimationFrame(this.frameLoop);
    this.onStatus('运行中');
  }

  togglePause() {
    if (this.paused) {
      this.resume();
    } else {
      this.pause();
    }
  }

  reset() {
    this.nes.reset();
    this.onStatus('已重置');
  }

  stop() {
    this.running = false;
    this.paused = false;

    if (this.rafId) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    this.leftSamples.length = 0;
    this.rightSamples.length = 0;

    this.nes = this.createNesCore();
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    if (this.audioContext && this.audioContext.state === 'running') {
      this.audioContext.suspend().catch(() => {});
    }

    this.onStatus('已停止');
  }

  setMuted(muted) {
    this.isMuted = Boolean(muted);
    if (this.gainNode) {
      this.gainNode.gain.value = this.isMuted ? 0 : 1;
    }
  }

  destroy() {
    this.stop();
    this.unbindKeyboard();

    if (this.scriptNode) {
      this.scriptNode.disconnect();
      this.scriptNode = null;
    }

    if (this.gainNode) {
      this.gainNode.disconnect();
      this.gainNode = null;
    }

    if (this.audioContext) {
      this.audioContext.close().catch(() => {});
      this.audioContext = null;
    }
  }

  async fetchRomAsBinaryString(romPath) {
    const response = await fetch(romPath);
    if (!response.ok) {
      throw new Error(`ROM 加载失败: ${response.status} ${response.statusText}`);
    }

    const bytes = new Uint8Array(await response.arrayBuffer());
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const chunk = bytes.subarray(i, i + chunkSize);
      binary += String.fromCharCode(...chunk);
    }
    return binary;
  }
}
