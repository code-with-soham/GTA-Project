import { useEffect, useRef, useState } from "react";
import { Play, Pause, Radio as RadioIcon, SkipForward } from "lucide-react";
const tracks = [
  {
    name: "Afterglow Drive",
    station: "Horizon FM",
    freq: "98.6",
    notes: [146.83, 174.61, 220, 261.63, 196, 220, 164.81, 196],
  },
  {
    name: "Neon Causeway",
    station: "Palm Radio",
    freq: "104.2",
    notes: [130.81, 196, 233.08, 261.63, 155.56, 233.08, 207.65, 174.61],
  },
];
export function Radio({ muted, volume }: { muted: boolean; volume: number }) {
  const [playing, setPlaying] = useState(false),
    [index, select] = useState(0),
    track = tracks[index],
    context = useRef<AudioContext | null>(null);
  useEffect(() => {
    if (!playing || muted) return;
    const ctx = context.current ?? new AudioContext();
    context.current = ctx;
    void ctx.resume().catch(() => {});
    let i = 0;
    const play = () => {
      const n = track.notes[i++ % track.notes.length];
      for (const [f, v] of [
        [n, 0.047],
        [n * 0.5, 0.03],
        [n * 1.498, 0.009],
      ]) {
        const osc = ctx.createOscillator(),
          gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.value = f;
        osc.connect(gain).connect(ctx.destination);
        gain.gain.setValueAtTime(0.0001, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(
          Math.max(0.0002, v * volume),
          ctx.currentTime + 0.07,
        );
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.8);
        osc.start();
        osc.stop(ctx.currentTime + 0.81);
        osc.onended = () => {
          osc.disconnect();
          gain.disconnect();
        };
      }
    };
    play();
    const timer = setInterval(play, 390);
    return () => clearInterval(timer);
  }, [playing, muted, volume, track]);
  useEffect(
    () => () => {
      void context.current?.close();
    },
    [],
  );
  return (
    <div className="radio-widget">
      <div className="radio-heading">
        <RadioIcon size={13} />
        <span>VICE AIRWAVES</span>
        <span className="frequency">{track.freq} FM</span>
      </div>
      <div className="radio-row">
        <button
          className={"cover-art station-" + index}
          aria-label={playing ? "Pause radio" : "Play radio"}
          onClick={() => setPlaying(!playing)}
        >
          <i />
          <span />
          <b>
            {playing ? (
              <Pause size={12} fill="currentColor" />
            ) : (
              <Play size={12} fill="currentColor" />
            )}
          </b>
        </button>
        <div className="song">
          <strong>{track.name}</strong>
          <small>{track.station}</small>
        </div>
        <div
          className={"waveform " + (playing && !muted ? "playing" : "")}
          aria-hidden
        >
          {[3, 6, 10, 5, 13, 20, 14, 9, 18, 13, 8, 12, 5, 9, 4].map((h, i) => (
            <i key={i} style={{ height: h, animationDelay: i * 0.08 + "s" }} />
          ))}
        </div>
        <button
          className="skip"
          aria-label="Next radio station"
          onClick={() => select((index + 1) % tracks.length)}
        >
          <SkipForward size={13} />
        </button>
      </div>
    </div>
  );
}
