/**
 * DolbyAudioEngine — Clean, Phase-Coherent Web Audio API Spatial DSP Engine
 *
 * Processing chain (when enabled):
 *  - Input headroom trim (prevents inter-stage digital clipping on hot masters)
 *  - 10-band parametric EQ (musical Q, zero resonant harshness)
 *  - Clean sub-bass shelf (60 Hz) + tight kick-punch peaking filter (76 Hz)
 *  - Gentle mastering glue compressor + balanced makeup loudness
 *  - Phase-coherent Mid/Side (M/S) stereo widener (zero comb-filtering)
 *  - Subtle warm studio ambience (high-passed > 260 Hz, low-passed < 3.2 kHz)
 *  - Smooth front HRTF crossfade during 3D head-tracking orbit
 *  - Transparent soft-knee safety limiter
 *
 * When disabled (OFF):
 *  - True unity stereo bypass directly to analyser -> master gain
 */

export const PRESETS = {
    dolby: {
        label: '🎧 Dolby Atmos',
        bands: [2.5, 3.0, 1.5, -1.0, 0.0, 1.0, 2.0, 2.5, 3.0, 2.5],
        compressor: { threshold: -14, knee: 24, ratio: 2.2, attack: 0.022, release: 0.18 },
        makeupGain: 1.32,
        stereoWidth: 1.24,
        midLevel: 0.98,
        bassBoost: 2.0,
        punchBoost: 1.5,
        reverbMix: 0.04,
        spatialDepth: 1.3,
    },
    dtsX: {
        label: '🔊 DTS:X',
        bands: [2.0, 3.5, 1.5, -1.5, 0.5, 1.5, 2.5, 3.0, 3.2, 2.5],
        compressor: { threshold: -14, knee: 20, ratio: 2.5, attack: 0.018, release: 0.16 },
        makeupGain: 1.36,
        stereoWidth: 1.32,
        midLevel: 0.96,
        bassBoost: 1.5,
        punchBoost: 2.5,
        reverbMix: 0.03,
        spatialDepth: 1.6,
    },
    dtsVirtualX: {
        label: '🎇 DTS Virtual:X',
        bands: [3.0, 3.5, 2.0, -1.0, 0.0, 1.0, 2.2, 2.8, 3.2, 3.0],
        compressor: { threshold: -15, knee: 22, ratio: 2.4, attack: 0.020, release: 0.18 },
        makeupGain: 1.34,
        stereoWidth: 1.38,
        midLevel: 0.95,
        bassBoost: 2.5,
        punchBoost: 2.0,
        reverbMix: 0.06,
        spatialDepth: 2.2,
    },
    flat: {
        label: '⚖️ Flat',
        bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        compressor: { threshold: -40, knee: 30, ratio: 1, attack: 0.02, release: 0.2 },
        makeupGain: 1.18,
        stereoWidth: 1.0,
        midLevel: 1.0,
        bassBoost: 0,
        punchBoost: 0,
        reverbMix: 0.0,
        spatialDepth: 1.0,
    },
    bassBoost: {
        label: '💥 Extra Bass',
        bands: [4.5, 5.0, 2.5, -0.5, 0.0, 0.5, 1.2, 1.8, 2.0, 1.5],
        compressor: { threshold: -14, knee: 22, ratio: 2.8, attack: 0.024, release: 0.18 },
        makeupGain: 1.28,
        stereoWidth: 1.16,
        midLevel: 1.0,
        bassBoost: 3.5,
        punchBoost: 3.0,
        reverbMix: 0.02,
        spatialDepth: 1.1,
    },
    vocal: {
        label: '🎤 Vocal',
        bands: [-1.0, -0.5, 0.5, 1.5, 3.0, 3.5, 2.8, 1.8, 1.5, 1.0],
        compressor: { threshold: -16, knee: 22, ratio: 2.3, attack: 0.015, release: 0.18 },
        makeupGain: 1.28,
        stereoWidth: 1.12,
        midLevel: 1.04,
        bassBoost: 0.0,
        punchBoost: 0.0,
        reverbMix: 0.04,
        spatialDepth: 1.0,
    },
    treble: {
        label: '✨ Crystal Clarity',
        bands: [1.0, 1.5, 0.5, -1.0, 0.5, 1.5, 2.5, 3.5, 4.0, 4.0],
        compressor: { threshold: -15, knee: 24, ratio: 2.2, attack: 0.018, release: 0.18 },
        makeupGain: 1.28,
        stereoWidth: 1.26,
        midLevel: 0.98,
        bassBoost: 0.5,
        punchBoost: 1.0,
        reverbMix: 0.03,
        spatialDepth: 1.2,
    },
    surround: {
        label: '🌐 7.1 Surround',
        bands: [2.0, 2.5, 1.0, -0.5, 0.0, 1.0, 2.0, 2.5, 2.8, 2.2],
        compressor: { threshold: -15, knee: 24, ratio: 2.4, attack: 0.020, release: 0.2 },
        makeupGain: 1.30,
        stereoWidth: 1.36,
        midLevel: 0.94,
        bassBoost: 1.8,
        punchBoost: 1.5,
        reverbMix: 0.08,
        spatialDepth: 2.6,
    },
    lounge: {
        label: '🎷 Warm Lounge',
        bands: [2.0, 2.5, 1.5, 0.5, 0.0, 0.5, 1.0, 1.5, 2.0, 1.5],
        compressor: { threshold: -16, knee: 24, ratio: 2.1, attack: 0.020, release: 0.2 },
        makeupGain: 1.26,
        stereoWidth: 1.18,
        midLevel: 1.0,
        bassBoost: 1.5,
        punchBoost: 1.0,
        reverbMix: 0.06,
        spatialDepth: 1.4,
    },
};

// 10-band EQ frequencies (Hz)
export const EQ_BANDS = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

// Smooth, natural studio room impulse response (0.36s cuts mobile convolution CPU overhead)
function createStudioImpulseResponse(ctx, duration = 0.36, decay = 4.6) {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * duration);
    const impulse = ctx.createBuffer(2, length, sampleRate);
    const left = impulse.getChannelData(0);
    const right = impulse.getChannelData(1);

    // Warm low-pass (~3.2 kHz) so ambience adds air & width without metallic hiss
    const lpAlpha = 0.22;
    let prevL = 0;
    let prevR = 0;
    const fadeInSamples = Math.floor(sampleRate * 0.012);

    for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, decay) * (i < fadeInSamples ? i / fadeInSamples : 1);
        const rawL = (Math.random() * 2 - 1) * env;
        const rawR = (Math.random() * 2 - 1) * env;

        prevL += lpAlpha * (rawL - prevL);
        prevR += lpAlpha * (rawR - prevR);

        left[i] = prevL * 0.4;
        right[i] = prevR * 0.4;
    }

    return impulse;
}

class DolbyAudioEngine {
    constructor() {
        this.ctx = null;
        this.source = null;
        this.inputTrim = null;
        this.filters = [];
        this.bassFilter = null;
        this.punchFilter = null;
        this.compressor = null;
        this.makeupGain = null;

        // Mid/Side (M/S) stereo matrix
        this.msSplitter = null;
        this.midGain = null;
        this.sideGainL = null;
        this.sideGainR = null;
        this.sideWidthGain = null;
        this.sideInvert = null;
        this.leftSum = null;
        this.rightSum = null;

        // Front direct stereo vs Front HRTF (crossfaded for 3D head-tracking)
        this.frontMerger = null;
        this.frontDirectGain = null;
        this.frontHrtfGain = null;

        // 3D HRTF Virtual Speakers (for head-tracking mode)
        this.pannerFL = null;
        this.pannerFR = null;

        // Clean studio ambience (HP > 260 Hz -> Convolver -> LP < 3.2 kHz)
        this.reverbHighpass = null;
        this.reverbPreDelay = null;
        this.convolver = null;
        this.reverbDamp = null;
        this.reverbWet = null;

        // Output stage & true stereo bypass
        this.limiter = null;
        this.wetChainGain = null;
        this.bypassGain = null;
        this.analyser = null;
        this.gainNode = null;

        this.connected = false;
        this.enabled = true;
        this.shouldBeActive = false;
        this.idleSuspendTimer = null;
        this.currentPreset = 'dolby';
        this.bands = [...PRESETS.dolby.bands];
    }

    init(audioElement, options = {}) {
        if (this.ctx) return;
        const {
            enabled = true,
            presetKey = 'dolby',
            bands = null,
            volume = 0.8,
        } = options;

        this.enabled = enabled;
        if ('audioSession' in navigator) {
            try { navigator.audioSession.type = 'playback'; } catch { /* ignore */ }
        }
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.ctx.onstatechange = () => {
            if (this.ctx && (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') && this.shouldBeActive) {
                this.ctx.resume().catch(() => {});
            }
        };
        this.source = this.ctx.createMediaElementSource(audioElement);

        // Gentle headroom trim so additive EQ + bass shelves stay distortion-free
        this.inputTrim = this.ctx.createGain();
        this.inputTrim.gain.value = 0.85;

        // ── 1. 10-band parametric EQ ─────────────────────────────────────────
        this.filters = EQ_BANDS.map((freq, i) => {
            const filter = this.ctx.createBiquadFilter();
            filter.type = i === 0 ? 'lowshelf' : i === EQ_BANDS.length - 1 ? 'highshelf' : 'peaking';
            filter.frequency.value = freq;
            filter.Q.value = 1.1;
            filter.gain.value = 0;
            return filter;
        });
        for (let i = 0; i < this.filters.length - 1; i++) {
            this.filters[i].connect(this.filters[i + 1]);
        }

        // ── 2. Clean Sub-Bass Shelf & Tight Kick Punch ──────────────────────
        this.bassFilter = this.ctx.createBiquadFilter();
        this.bassFilter.type = 'lowshelf';
        this.bassFilter.frequency.value = 60;
        this.bassFilter.gain.value = 2.0;

        this.punchFilter = this.ctx.createBiquadFilter();
        this.punchFilter.type = 'peaking';
        this.punchFilter.frequency.value = 76;
        this.punchFilter.Q.value = 1.0;
        this.punchFilter.gain.value = 1.5;

        // ── 3. Transparent Glue Compressor + Controlled Makeup Gain ─────────
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -16;
        this.compressor.knee.value = 24;
        this.compressor.ratio.value = 2.2;
        this.compressor.attack.value = 0.022;
        this.compressor.release.value = 0.18;

        this.makeupGain = this.ctx.createGain();
        this.makeupGain.gain.value = 1.24;

        // ── 4. Phase-Coherent Mid/Side (M/S) Stereo Matrix ──────────────────
        this.msSplitter = this.ctx.createChannelSplitter(2);
        this.midGain = this.ctx.createGain();
        this.midGain.gain.value = 0.5;

        this.sideGainL = this.ctx.createGain();
        this.sideGainL.gain.value = 0.5;
        this.sideGainR = this.ctx.createGain();
        this.sideGainR.gain.value = -0.5;

        this.sideWidthGain = this.ctx.createGain();
        this.sideWidthGain.gain.value = 1.24;

        this.sideInvert = this.ctx.createGain();
        this.sideInvert.gain.value = -1.0;

        this.leftSum = this.ctx.createGain();
        this.leftSum.gain.value = 1.0;
        this.rightSum = this.ctx.createGain();
        this.rightSum.gain.value = 1.0;

        this.frontMerger = this.ctx.createChannelMerger(2);
        this.frontDirectGain = this.ctx.createGain();
        this.frontDirectGain.gain.value = 1.0;
        this.frontHrtfGain = this.ctx.createGain();
        this.frontHrtfGain.gain.value = 0.0;

        // ── 5. Virtual 3D HRTF Speakers (active during 3D head-tracking) ───
        const createPanner = (x, y, z) => {
            const p = this.ctx.createPanner();
            p.panningModel = 'HRTF';
            p.distanceModel = 'inverse';
            p.refDistance = 1;
            p.maxDistance = 10000;
            p.rolloffFactor = 0;
            p.coneInnerAngle = 360;
            p.coneOuterAngle = 360;
            p.coneOuterGain = 0;
            if (p.positionX) {
                p.positionX.value = x;
                p.positionY.value = y;
                p.positionZ.value = z;
            } else {
                p.setPosition(x, y, z);
            }
            return p;
        };

        this.pannerFL = createPanner(-1.2, 0, -1);
        this.pannerFR = createPanner(1.2, 0, -1);

        // ── 6. Warm Studio-Damped Ambience (no mud, no harsh highs) ─────────
        this.reverbHighpass = this.ctx.createBiquadFilter();
        this.reverbHighpass.type = 'highpass';
        this.reverbHighpass.frequency.value = 260;
        this.reverbHighpass.Q.value = 0.707;

        this.reverbPreDelay = this.ctx.createDelay();
        this.reverbPreDelay.delayTime.value = 0.016;

        this.convolver = this.ctx.createConvolver();
        this.convolver.normalize = true;
        this.convolver.buffer = createStudioImpulseResponse(this.ctx);

        this.reverbDamp = this.ctx.createBiquadFilter();
        this.reverbDamp.type = 'lowpass';
        this.reverbDamp.frequency.value = 3200;
        this.reverbDamp.Q.value = 0.707;

        this.reverbWet = this.ctx.createGain();
        this.reverbWet.gain.value = 0.04;

        // ── 7. Smooth Mastering Safety Limiter & Bypass Gate ────────────────
        this.limiter = this.ctx.createDynamicsCompressor();
        this.limiter.threshold.value = -1.0;
        this.limiter.knee.value = 6;
        this.limiter.ratio.value = 12;
        this.limiter.attack.value = 0.002;
        this.limiter.release.value = 0.12;

        this.wetChainGain = this.ctx.createGain();
        this.wetChainGain.gain.value = enabled ? 1.0 : 0.0;

        this.bypassGain = this.ctx.createGain();
        this.bypassGain.gain.value = enabled ? 0.0 : 1.0;

        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = 256;

        this.gainNode = this.ctx.createGain();
        this.gainNode.gain.value = volume;

        // ── Wire Audio Graph ─────────────────────────────────────────────────

        // Branch A: True Unity Stereo Bypass
        this.source.connect(this.bypassGain);
        this.bypassGain.connect(this.analyser);

        // Branch B: Mastering Spatial DSP Chain
        this.source.connect(this.inputTrim);
        this.inputTrim.connect(this.filters[0]);
        this.filters[this.filters.length - 1].connect(this.bassFilter);
        this.bassFilter.connect(this.punchFilter);
        this.punchFilter.connect(this.compressor);
        this.compressor.connect(this.makeupGain);

        // M/S Stereo Split & Coherent Recombine (Zero Comb-Filtering)
        this.makeupGain.connect(this.msSplitter);

        this.msSplitter.connect(this.midGain, 0);
        this.msSplitter.connect(this.midGain, 1);

        this.msSplitter.connect(this.sideGainL, 0);
        this.msSplitter.connect(this.sideGainR, 1);
        this.sideGainL.connect(this.sideWidthGain);
        this.sideGainR.connect(this.sideWidthGain);
        this.sideWidthGain.connect(this.sideInvert);

        this.midGain.connect(this.leftSum);
        this.sideWidthGain.connect(this.leftSum);

        this.midGain.connect(this.rightSum);
        this.sideInvert.connect(this.rightSum);

        // Front Direct Stereo Core (centered listening)
        this.leftSum.connect(this.frontMerger, 0, 0);
        this.rightSum.connect(this.frontMerger, 0, 1);
        this.frontMerger.connect(this.frontDirectGain);
        this.frontDirectGain.connect(this.limiter);

        // Front HRTF Speakers (smoothly crossfaded during 3D head-tracking orbit)
        this.leftSum.connect(this.pannerFL);
        this.rightSum.connect(this.pannerFR);
        this.pannerFL.connect(this.frontHrtfGain);
        this.pannerFR.connect(this.frontHrtfGain);
        this.frontHrtfGain.connect(this.limiter);

        // Clean Stereo Studio Ambience Send
        this.frontMerger.connect(this.reverbHighpass);
        this.reverbHighpass.connect(this.reverbPreDelay);
        this.reverbPreDelay.connect(this.convolver);
        this.convolver.connect(this.reverbDamp);
        this.reverbDamp.connect(this.reverbWet);
        this.reverbWet.connect(this.limiter);

        // Final Output Sum
        this.limiter.connect(this.wetChainGain);
        this.wetChainGain.connect(this.analyser);
        this.analyser.connect(this.gainNode);
        this.gainNode.connect(this.ctx.destination);

        this.connected = true;

        if (PRESETS[presetKey]) {
            this.applyPreset(presetKey);
        } else {
            this.applyPreset('dolby');
        }
        if (Array.isArray(bands) && bands.length === EQ_BANDS.length) {
            bands.forEach((g, idx) => this.setBand(idx, g));
        }
        this.setEnabled(enabled);
    }

    async resume() {
        this.shouldBeActive = true;
        if (this.idleSuspendTimer) {
            clearTimeout(this.idleSuspendTimer);
            this.idleSuspendTimer = null;
        }
        if ('audioSession' in navigator) {
            try { navigator.audioSession.type = 'playback'; } catch { /* ignore */ }
        }
        if (this.ctx && (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted')) {
            try { await this.ctx.resume(); } catch { /* ignore */ }
        }
    }

    setPlaybackActive(active) {
        this.shouldBeActive = Boolean(active);
        if (this.idleSuspendTimer) {
            clearTimeout(this.idleSuspendTimer);
            this.idleSuspendTimer = null;
        }
        if (!this.shouldBeActive && this.ctx && this.ctx.state === 'running') {
            // Put audio hardware DSP thread to sleep after 1.5s when paused to save mobile battery
            this.idleSuspendTimer = setTimeout(() => {
                if (!this.shouldBeActive && this.ctx && this.ctx.state === 'running') {
                    this.ctx.suspend().catch(() => {});
                }
            }, 1500);
        }
    }

    setEnabled(enabled) {
        this.enabled = Boolean(enabled);
        if (!this.connected || !this.ctx) return;
        const t = this.ctx.currentTime;
        this.wetChainGain.gain.setTargetAtTime(this.enabled ? 1.0 : 0.0, t, 0.03);
        this.bypassGain.gain.setTargetAtTime(this.enabled ? 0.0 : 1.0, t, 0.03);
    }

    applyPreset(presetKey) {
        const preset = PRESETS[presetKey];
        if (!preset) return;
        this.currentPreset = presetKey;
        this.bands = [...preset.bands];

        if (!this.connected || !this.ctx) return;
        const t = this.ctx.currentTime;

        // 10-band EQ
        preset.bands.forEach((gain, i) => {
            if (this.filters[i]) this.filters[i].gain.setTargetAtTime(gain, t, 0.05);
        });

        // Glue Compressor
        const c = preset.compressor;
        this.compressor.threshold.setTargetAtTime(c.threshold, t, 0.08);
        this.compressor.knee.setTargetAtTime(c.knee, t, 0.08);
        this.compressor.ratio.setTargetAtTime(c.ratio, t, 0.08);
        this.compressor.attack.setTargetAtTime(c.attack, t, 0.08);
        this.compressor.release.setTargetAtTime(c.release, t, 0.08);

        // Sub-bass shelf + kick punch + balanced makeup gain
        this.bassFilter.gain.setTargetAtTime(preset.bassBoost ?? 0, t, 0.05);
        if (this.punchFilter) {
            this.punchFilter.gain.setTargetAtTime(preset.punchBoost ?? 0, t, 0.05);
        }
        if (this.makeupGain) {
            this.makeupGain.gain.setTargetAtTime(preset.makeupGain ?? 1.2, t, 0.05);
        }

        // Phase-Coherent M/S Imaging
        const width = preset.stereoWidth ?? 1.0;
        const mid = (preset.midLevel ?? 1.0) * 0.5;
        const depth = preset.spatialDepth ?? 1.0;

        this.midGain.gain.setTargetAtTime(mid, t, 0.05);
        this.sideWidthGain.gain.setTargetAtTime(width, t, 0.05);

        // Update 3D front speakers for head-tracking mode
        const updatePanner = (p, x, y, z) => {
            if (!p) return;
            if (p.positionX) {
                p.positionX.setTargetAtTime(x, t, 0.08);
                p.positionY.setTargetAtTime(y, t, 0.08);
                p.positionZ.setTargetAtTime(z, t, 0.08);
            } else {
                p.setPosition(x, y, z);
            }
        };
        updatePanner(this.pannerFL, -1.1 * width, 0, -1 * depth);
        updatePanner(this.pannerFR, 1.1 * width, 0, -1 * depth);

        // Subtle studio ambience
        this.reverbWet.gain.setTargetAtTime(preset.reverbMix ?? 0.04, t, 0.08);
    }

    setBand(index, gainDb) {
        this.bands[index] = gainDb;
        if (this.connected && this.filters[index] && this.ctx) {
            this.filters[index].gain.setTargetAtTime(gainDb, this.ctx.currentTime, 0.02);
        }
    }

    setVolume(v) {
        if (this.gainNode && this.ctx) {
            this.gainNode.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02);
        }
    }

    // 3D Spatial Audio / Head Tracking Controller
    setListenerOrientation(yawDeg, pitchDeg) {
        if (!this.ctx) return;

        // Crossfade front speakers between crisp stereo (centered) and full 3D HRTF (head-tracked)
        const isCentered = Math.abs(yawDeg) < 1 && Math.abs(pitchDeg) < 1;
        const t = this.ctx.currentTime;
        if (this.frontDirectGain && this.frontHrtfGain) {
            this.frontDirectGain.gain.setTargetAtTime(isCentered ? 1.0 : 0.0, t, 0.05);
            this.frontHrtfGain.gain.setTargetAtTime(isCentered ? 0.0 : 1.0, t, 0.05);
        }

        const yawRad = yawDeg * (Math.PI / 180);
        const pitchRad = pitchDeg * (Math.PI / 180);

        const fx = Math.sin(yawRad) * Math.cos(pitchRad);
        const fy = Math.sin(pitchRad);
        const fz = -Math.cos(yawRad) * Math.cos(pitchRad);

        const ux = -Math.sin(yawRad) * Math.sin(pitchRad);
        const uy = Math.cos(pitchRad);
        const uz = Math.cos(yawRad) * Math.sin(pitchRad);

        const listener = this.ctx.listener;

        if (listener.forwardX) {
            listener.forwardX.setTargetAtTime(fx, t, 0.08);
            listener.forwardY.setTargetAtTime(fy, t, 0.08);
            listener.forwardZ.setTargetAtTime(fz, t, 0.08);
            listener.upX.setTargetAtTime(Math.abs(ux) < 1e-6 ? 0 : ux, t, 0.08);
            listener.upY.setTargetAtTime(uy, t, 0.08);
            listener.upZ.setTargetAtTime(Math.abs(uz) < 1e-6 ? 0 : uz, t, 0.08);
        } else if (listener.setOrientation) {
            listener.setOrientation(fx, fy, fz, Math.abs(ux) < 1e-6 ? 0 : ux, uy, Math.abs(uz) < 1e-6 ? 0 : uz);
        }
    }

    getAnalyserData() {
        if (!this.analyser) return new Uint8Array(0);
        const data = new Uint8Array(this.analyser.frequencyBinCount);
        this.analyser.getByteFrequencyData(data);
        return data;
    }

    destroy() {
        if (this.ctx) {
            this.ctx.close();
            this.ctx = null;
        }
        this.connected = false;
    }
}

// Singleton
export const dolbyEngine = new DolbyAudioEngine();
