/**
 * DolbyAudioEngine — Clean Web Audio API Spatial DSP Engine
 *
 * Processing chain (when enabled):
 *  - 10-band parametric EQ
 *  - Series bass-harmonic shelf (zero parallel phase leakage)
 *  - Dynamic range compressor (Dolby/DTS loudness & punch)
 *  - Phase-coherent Mid/Side (M/S) front stereo widener (crisp, zero comb-filtering)
 *  - Surround Side HRTF speakers with Haas spatial depth (rolloffFactor = 0)
 *  - Warm studio-filtered convolution reverb on Rear HRTF speakers
 *  - Dynamic front HRTF crossfade when 3D head-tracking is moved off-center
 *  - Output safety limiter
 *
 * When disabled (OFF):
 *  - True stereo bypass directly to analyser -> master gain
 */

export const PRESETS = {
    dolby: {
        label: '🎯 Dolby 3D',
        bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        compressor: { threshold: -18, knee: 30, ratio: 4, attack: 0.003, release: 0.25 },
        stereoWidth: 1.4,
        bassBoost: 0,
        haasDelay: 0.012,
        reverbMix: 0.1,
        spatialDepth: 1.0,
        surroundMix: 0.22,
    },
    dtsX: {
        label: '🎫 DTS:X',
        bands: [1, 1, 0, -1, 0, 0, 1, 2, 3, 3],
        compressor: { threshold: -16, knee: 20, ratio: 5, attack: 0.002, release: 0.2 },
        stereoWidth: 1.5,
        bassBoost: 2,
        haasDelay: 0.015,
        reverbMix: 0.15,
        spatialDepth: 2.0,
        surroundMix: 0.3,
    },
    dtsVirtualX: {
        label: '🎇 DTS Virtual:X',
        bands: [3, 2, 1, 0, 0, 1, 2, 3, 4, 4],
        compressor: { threshold: -18, knee: 25, ratio: 6, attack: 0.003, release: 0.25 },
        stereoWidth: 1.8,
        bassBoost: 4,
        haasDelay: 0.025,
        reverbMix: 0.25,
        spatialDepth: 3.5,
        surroundMix: 0.4,
    },
    flat: {
        label: '⚖️ Flat',
        bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        compressor: { threshold: -50, knee: 40, ratio: 1, attack: 0.003, release: 0.25 },
        stereoWidth: 1.0,
        bassBoost: 0,
        haasDelay: 0.0,
        reverbMix: 0.0,
        spatialDepth: 1.0,
        surroundMix: 0.0,
    },
    bassBoost: {
        label: '🔊 Bass Boost',
        bands: [7, 6, 5, 3, 1, 0, 0, 0, 0, 0],
        compressor: { threshold: -24, knee: 30, ratio: 8, attack: 0.003, release: 0.25 },
        stereoWidth: 1.2,
        bassBoost: 6,
        haasDelay: 0.005,
        reverbMix: 0.05,
        spatialDepth: 1.0,
        surroundMix: 0.15,
    },
    vocal: {
        label: '🎤 Vocal',
        bands: [-2, -1, 0, 2, 4, 5, 4, 2, 1, 0],
        compressor: { threshold: -20, knee: 20, ratio: 6, attack: 0.003, release: 0.25 },
        stereoWidth: 1.2,
        bassBoost: 0,
        haasDelay: 0.008,
        reverbMix: 0.1,
        spatialDepth: 1.0,
        surroundMix: 0.15,
    },
    treble: {
        label: '✨ Treble',
        bands: [0, 0, 0, -1, 0, 1, 2, 3, 4, 5],
        compressor: { threshold: -26, knee: 30, ratio: 8, attack: 0.003, release: 0.25 },
        stereoWidth: 1.4,
        bassBoost: 0,
        haasDelay: 0.012,
        reverbMix: 0.1,
        spatialDepth: 1.0,
        surroundMix: 0.2,
    },
    surround: {
        label: '🌐 7.1 Surround',
        bands: [2, 1, 0, 0, 0, 0, 0, 1, 2, 2],
        compressor: { threshold: -20, knee: 25, ratio: 6, attack: 0.005, release: 0.3 },
        stereoWidth: 1.25,
        bassBoost: 3,
        haasDelay: 0.02,
        reverbMix: 0.35,
        spatialDepth: 4.0,
        surroundMix: 0.42,
    },
    lounge: {
        label: '🎷 Lounge',
        bands: [2, 2, 1, 1, -1, -1, 0, 1, 2, 2],
        compressor: { threshold: -20, knee: 25, ratio: 6, attack: 0.003, release: 0.25 },
        stereoWidth: 1.3,
        bassBoost: 1,
        haasDelay: 0.01,
        reverbMix: 0.2,
        spatialDepth: 1.5,
        surroundMix: 0.22,
    },
};

// 10-band EQ frequencies (Hz)
export const EQ_BANDS = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

// Warm, studio-damped synthetic impulse response (early reflections + low-passed stereo tail)
function createStudioImpulseResponse(ctx, duration = 1.1, decay = 2.8) {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * duration);
    const impulse = ctx.createBuffer(2, length, sampleRate);
    const left = impulse.getChannelData(0);
    const right = impulse.getChannelData(1);

    // One-pole lowpass (~4.8 kHz rolloff) to keep reverb warm without harsh hiss
    const lpAlpha = 0.38;
    let prevL = 0;
    let prevR = 0;
    const fadeInSamples = Math.floor(sampleRate * 0.006);

    for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, decay) * (i < fadeInSamples ? i / fadeInSamples : 1);
        const rawL = (Math.random() * 2 - 1) * env;
        const rawR = (Math.random() * 2 - 1) * env;

        prevL += lpAlpha * (rawL - prevL);
        prevR += lpAlpha * (rawR - prevR);

        left[i] = prevL * 0.55;
        right[i] = prevR * 0.55;
    }

    // Subtle early room reflections
    const taps = [
        [Math.floor(sampleRate * 0.010), 0.28, 0.14],
        [Math.floor(sampleRate * 0.018), 0.12, 0.24],
        [Math.floor(sampleRate * 0.027), 0.18, 0.10],
        [Math.floor(sampleRate * 0.039), 0.08, 0.15],
    ];
    for (const [idx, gL, gR] of taps) {
        if (idx < length) {
            left[idx] += gL;
            right[idx] += gR;
        }
    }

    return impulse;
}

class DolbyAudioEngine {
    constructor() {
        this.ctx = null;
        this.source = null;
        this.filters = [];
        this.bassFilter = null;
        this.compressor = null;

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

        // Side surround channels (Side-only + Haas delay)
        this.surroundHpL = null;
        this.surroundHpR = null;
        this.haasDelayL = null;
        this.haasDelayR = null;
        this.surroundGainL = null;
        this.surroundGainR = null;

        // 3D HRTF Virtual Speakers (rolloffFactor = 0 so no unwanted volume loss)
        this.pannerFL = null;
        this.pannerFR = null;
        this.pannerSL = null;
        this.pannerSR = null;
        this.pannerRL = null;
        this.pannerRR = null;

        // Warm studio convolution reverb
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

        // ── 1. 10-band parametric EQ ─────────────────────────────────────────
        this.filters = EQ_BANDS.map((freq, i) => {
            const filter = this.ctx.createBiquadFilter();
            filter.type = i === 0 ? 'lowshelf' : i === EQ_BANDS.length - 1 ? 'highshelf' : 'peaking';
            filter.frequency.value = freq;
            filter.Q.value = 1.4;
            filter.gain.value = 0;
            return filter;
        });
        for (let i = 0; i < this.filters.length - 1; i++) {
            this.filters[i].connect(this.filters[i + 1]);
        }

        // ── 2. Series Bass Enhancer (clean, zero parallel comb-filtering) ────
        this.bassFilter = this.ctx.createBiquadFilter();
        this.bassFilter.type = 'lowshelf';
        this.bassFilter.frequency.value = 105;
        this.bassFilter.gain.value = 0;

        // ── 3. Dynamic range compressor ──────────────────────────────────────
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -18;
        this.compressor.knee.value = 30;
        this.compressor.ratio.value = 4;
        this.compressor.attack.value = 0.003;
        this.compressor.release.value = 0.25;

        // ── 4. Mid/Side (M/S) Stereo Matrix ──────────────────────────────────
        this.msSplitter = this.ctx.createChannelSplitter(2);
        this.midGain = this.ctx.createGain();
        this.midGain.gain.value = 0.5;

        this.sideGainL = this.ctx.createGain();
        this.sideGainL.gain.value = 0.5;
        this.sideGainR = this.ctx.createGain();
        this.sideGainR.gain.value = -0.5;

        this.sideWidthGain = this.ctx.createGain();
        this.sideWidthGain.gain.value = 1.4;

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

        // ── 5. Surround Side Stage (Side-only > 220 Hz + Haas Depth) ─────────
        this.surroundHpL = this.ctx.createBiquadFilter();
        this.surroundHpL.type = 'highpass';
        this.surroundHpL.frequency.value = 220;
        this.surroundHpL.Q.value = 0.707;

        this.surroundHpR = this.ctx.createBiquadFilter();
        this.surroundHpR.type = 'highpass';
        this.surroundHpR.frequency.value = 220;
        this.surroundHpR.Q.value = 0.707;

        this.haasDelayL = this.ctx.createDelay();
        this.haasDelayR = this.ctx.createDelay();
        this.haasDelayL.delayTime.value = 0.012;
        this.haasDelayR.delayTime.value = 0.016; // slight L/R asymmetry for natural width

        this.surroundGainL = this.ctx.createGain();
        this.surroundGainL.gain.value = 0.22;
        this.surroundGainR = this.ctx.createGain();
        this.surroundGainR.gain.value = 0.22;

        // ── 6. Virtual 7.1 HRTF Speakers (rolloffFactor = 0 preserves level) ─
        const createPanner = (x, y, z) => {
            const p = this.ctx.createPanner();
            p.panningModel = 'HRTF';
            p.distanceModel = 'inverse';
            p.refDistance = 1;
            p.maxDistance = 10000;
            p.rolloffFactor = 0; // Keep full tonal balance regardless of spatialDepth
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

        this.pannerFL = createPanner(-1, 0, -1);
        this.pannerFR = createPanner(1, 0, -1);
        this.pannerSL = createPanner(-2, 0, 0);
        this.pannerSR = createPanner(2, 0, 0);
        this.pannerRL = createPanner(-1.5, 0, 1.5);
        this.pannerRR = createPanner(1.5, 0, 1.5);

        // ── 7. Warm Studio-Filtered Convolution Reverb ───────────────────────
        this.reverbPreDelay = this.ctx.createDelay();
        this.reverbPreDelay.delayTime.value = 0.014;

        this.convolver = this.ctx.createConvolver();
        this.convolver.buffer = createStudioImpulseResponse(this.ctx);

        this.reverbDamp = this.ctx.createBiquadFilter();
        this.reverbDamp.type = 'lowpass';
        this.reverbDamp.frequency.value = 5500;
        this.reverbDamp.Q.value = 0.707;

        this.reverbWet = this.ctx.createGain();
        this.reverbWet.gain.value = 0.1;

        // ── 8. Output Limiter, Bypass Gate, Analyser & Master Gain ───────────
        this.limiter = this.ctx.createDynamicsCompressor();
        this.limiter.threshold.value = -1;
        this.limiter.knee.value = 4;
        this.limiter.ratio.value = 20;
        this.limiter.attack.value = 0.001;
        this.limiter.release.value = 0.1;

        this.wetChainGain = this.ctx.createGain();
        this.wetChainGain.gain.value = enabled ? 1.0 : 0.0;

        this.bypassGain = this.ctx.createGain();
        this.bypassGain.gain.value = enabled ? 0.0 : 1.0;

        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = 256;

        this.gainNode = this.ctx.createGain();
        this.gainNode.gain.value = volume;

        // ── Wire Audio Graph ─────────────────────────────────────────────────

        // Branch A: True Stereo Bypass
        this.source.connect(this.bypassGain);
        this.bypassGain.connect(this.analyser);

        // Branch B: Spatial DSP Chain
        this.source.connect(this.filters[0]);
        this.filters[this.filters.length - 1].connect(this.bassFilter);
        this.bassFilter.connect(this.compressor);

        // M/S Stereo Split & Recombine
        this.compressor.connect(this.msSplitter);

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

        // Front Stereo Core (crisp, uncolored stereo when centered)
        this.leftSum.connect(this.frontMerger, 0, 0);
        this.rightSum.connect(this.frontMerger, 0, 1);
        this.frontMerger.connect(this.frontDirectGain);
        this.frontDirectGain.connect(this.limiter);

        // Front HRTF Speakers (engaged smoothly during 3D head-tracking)
        this.leftSum.connect(this.pannerFL);
        this.rightSum.connect(this.pannerFR);
        this.pannerFL.connect(this.frontHrtfGain);
        this.pannerFR.connect(this.frontHrtfGain);
        this.frontHrtfGain.connect(this.limiter);

        // Surround Side L/R HRTF Speakers (Side-only > 220 Hz + Haas delay)
        this.sideWidthGain.connect(this.surroundHpL);
        this.surroundHpL.connect(this.haasDelayL);
        this.haasDelayL.connect(this.surroundGainL);
        this.surroundGainL.connect(this.pannerSL);
        this.pannerSL.connect(this.limiter);

        this.sideInvert.connect(this.surroundHpR);
        this.surroundHpR.connect(this.haasDelayR);
        this.haasDelayR.connect(this.surroundGainR);
        this.surroundGainR.connect(this.pannerSR);
        this.pannerSR.connect(this.limiter);

        // Rear L/R Warm Studio Reverb
        this.compressor.connect(this.reverbPreDelay);
        this.reverbPreDelay.connect(this.convolver);
        this.convolver.connect(this.reverbDamp);
        this.reverbDamp.connect(this.reverbWet);

        const reverbSplitter = this.ctx.createChannelSplitter(2);
        this.reverbWet.connect(reverbSplitter);
        reverbSplitter.connect(this.pannerRL, 0);
        reverbSplitter.connect(this.pannerRR, 1);
        this.pannerRL.connect(this.limiter);
        this.pannerRR.connect(this.limiter);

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
        if ('audioSession' in navigator) {
            try { navigator.audioSession.type = 'playback'; } catch { /* ignore */ }
        }
        if (this.ctx && (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted')) {
            try { await this.ctx.resume(); } catch { /* ignore */ }
        }
    }

    setPlaybackActive(active) {
        this.shouldBeActive = Boolean(active);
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

        // Compressor
        const c = preset.compressor;
        this.compressor.threshold.setTargetAtTime(c.threshold, t, 0.08);
        this.compressor.knee.setTargetAtTime(c.knee, t, 0.08);
        this.compressor.ratio.setTargetAtTime(c.ratio, t, 0.08);
        this.compressor.attack.setTargetAtTime(c.attack, t, 0.08);
        this.compressor.release.setTargetAtTime(c.release, t, 0.08);

        // Series bass shelf
        this.bassFilter.gain.setTargetAtTime(preset.bassBoost, t, 0.05);

        // M/S Stereo Width & Surround Side Mix
        const width = preset.stereoWidth ?? 1.0;
        const surround = preset.surroundMix ?? 0.0;
        const depth = preset.spatialDepth ?? 1.0;

        this.sideWidthGain.gain.setTargetAtTime(width, t, 0.05);
        this.surroundGainL.gain.setTargetAtTime(surround, t, 0.05);
        this.surroundGainR.gain.setTargetAtTime(surround, t, 0.05);

        const baseDelay = preset.haasDelay || 0;
        this.haasDelayL.delayTime.setTargetAtTime(baseDelay, t, 0.08);
        this.haasDelayR.delayTime.setTargetAtTime(baseDelay > 0 ? baseDelay + 0.004 : 0, t, 0.08);

        // Position virtual HRTF speakers smoothly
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

        updatePanner(this.pannerFL, -1 * width, 0, -1 * depth);
        updatePanner(this.pannerFR, 1 * width, 0, -1 * depth);
        updatePanner(this.pannerSL, -2 * width * depth, 0, 0);
        updatePanner(this.pannerSR, 2 * width * depth, 0, 0);
        updatePanner(this.pannerRL, -1.5 * width, 0, 1.5 * depth);
        updatePanner(this.pannerRR, 1.5 * width, 0, 1.5 * depth);

        // Warm studio reverb level
        this.reverbWet.gain.setTargetAtTime(preset.reverbMix, t, 0.08);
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
