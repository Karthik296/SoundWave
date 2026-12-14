import { useEffect, useRef } from 'react';
import { SlidersHorizontal, X, ShieldCheck, Volume2, Headphones, Sparkles } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { PRESETS, EQ_BANDS, dolbyEngine } from '../services/audioEngine';
import './Equalizer.css';

export default function Equalizer({ onClose }) {
    const { currentPreset, eqBands, applyPreset, setEqBand, dolbyEnabled, toggleDolby, isIos } = usePlayer();
    const canvasRef = useRef(null);
    const animRef = useRef(null);

    useEffect(() => {
        const drawSpectrum = () => {
            const canvas = canvasRef.current;
            if (!canvas) return;
            const ctx = canvas.getContext('2d');
            const data = dolbyEngine.getAnalyserData();
            const W = canvas.width, H = canvas.height;
            ctx.clearRect(0, 0, W, H);

            const barW = W / data.length * 2.5;
            const grad = ctx.createLinearGradient(0, H, 0, 0);
            grad.addColorStop(0, '#fa243c');
            grad.addColorStop(0.55, '#ff375f');
            grad.addColorStop(1, '#ff7a90');

            for (let i = 0; i < data.length; i++) {
                const bh = (data[i] / 255) * H;
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.roundRect(i * barW * 1.2, H - bh, barW, bh, 2);
                ctx.fill();
            }
            animRef.current = requestAnimationFrame(drawSpectrum);
        };

        animRef.current = requestAnimationFrame(drawSpectrum);
        return () => cancelAnimationFrame(animRef.current);
    }, []);

    const cleanPresetLabel = (label) => label.replace(/^[^\w\s]+/, '').trim();

    return (
        <div className="eq-overlay" onClick={onClose}>
            <div className="eq-panel" onClick={e => e.stopPropagation()}>
                <div className="eq-header">
                    <div className="eq-title">
                        <SlidersHorizontal size={18} color="#ff375f" />
                        <span>SoundWave Studio DSP</span>
                    </div>
                    <div className="eq-header-right">
                        <img src="/dolby-atmos-badge.png" alt="Dolby Atmos" className="eq-brand-badge" />
                        <img src="/dts-x-logo.png" alt="DTS:X" className="eq-brand-badge" />
                        <button
                            className={`dolby-toggle ${dolbyEnabled ? 'on' : 'off'}`}
                            onClick={toggleDolby}
                        >
                            {dolbyEnabled ? 'ON' : 'OFF'}
                        </button>
                        <button className="eq-close" onClick={onClose} aria-label="Close Equalizer">
                            <X size={15} />
                        </button>
                    </div>
                </div>

                <div className="spectrum-wrap">
                    <canvas ref={canvasRef} className="spectrum-canvas" width={600} height={80} />
                    <div className="spectrum-label">Live Frequency Analyser</div>
                </div>

                <div className="eq-presets">
                    {Object.entries(PRESETS).map(([key, preset]) => (
                        <button
                            key={key}
                            className={`preset-btn ${currentPreset === key ? 'active' : ''}`}
                            onClick={() => applyPreset(key)}
                        >
                            {cleanPresetLabel(preset.label)}
                        </button>
                    ))}
                </div>

                <div className="eq-sliders">
                    {EQ_BANDS.map((freq, i) => (
                        <div key={freq} className="eq-band">
                            <span className="band-gain">
                                {eqBands[i] > 0 ? '+' : ''}{Math.round(eqBands[i])}
                            </span>
                            <input
                                type="range"
                                className="band-slider"
                                min="-12" max="12" step="0.5"
                                value={eqBands[i]}
                                orient="vertical"
                                onChange={e => setEqBand(i, parseFloat(e.target.value))}
                                style={{ '--level': `${((eqBands[i] + 12) / 24) * 100}%` }}
                            />
                            <span className="band-freq">
                                {freq >= 1000 ? `${freq / 1000}k` : freq}
                            </span>
                        </div>
                    ))}
                </div>

                <div className="eq-info">
                    <div className="info-chip"><Volume2 size={12} /> 68Hz Beat Punch + Limiter</div>
                    <div className="info-chip"><Headphones size={12} /> M/S Spatial Surround</div>
                    <div className="info-chip"><Sparkles size={12} /> High-Output Makeup Gain</div>
                    <div className="info-chip"><ShieldCheck size={12} /> Zero-Clip Headroom</div>
                </div>
                {isIos && dolbyEnabled && (
                    <p style={{ marginTop: 10, fontSize: 12, color: '#f59e0b', textAlign: 'center' }}>
                        iPhone note: iOS Safari may pause Web Audio EQ when switching apps. Keep OFF for lock-screen continuity.
                    </p>
                )}
            </div>
        </div>
    );
}
