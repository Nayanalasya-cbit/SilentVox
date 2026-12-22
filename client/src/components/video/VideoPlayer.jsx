import { useCallback, useEffect, useRef, useState } from "react";
import Icon from "../ui/Icon";
import { formatDuration } from "../../utils/format";

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

/**
 * Custom video player built on the HTML5 <video> element.
 * The browser handles decoding and streaming (it requests the file in chunks
 * using HTTP Range requests); we only draw our own controls on top.
 *
 * Render it with key={videoId} so a new video starts with fresh state.
 *
 * Keyboard: Space/K play-pause, J/L or ←/→ seek, ↑/↓ volume, M mute, F fullscreen.
 */
export default function VideoPlayer({ src, poster, onFirstPlay }) {
  const containerRef = useRef(null);
  const videoRef = useRef(null);
  const hideTimer = useRef(null);
  const hasPlayed = useRef(false);

  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);

  const togglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused || v.ended) v.play().catch(() => {});
    else v.pause();
  }, []);

  const seekBy = useCallback((seconds) => {
    const v = videoRef.current;
    if (v) v.currentTime = Math.min(Math.max(v.currentTime + seconds, 0), v.duration || 0);
  }, []);

  const changeVolume = useCallback((value) => {
    const v = videoRef.current;
    if (!v) return;
    v.volume = Math.min(Math.max(value, 0), 1);
    v.muted = v.volume === 0;
  }, []);

  const toggleMute = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    if (!v.muted && v.volume === 0) v.volume = 0.5;
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen();
    else containerRef.current?.requestFullscreen?.();
  }, []);

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // Controls fade out while playing if the mouse is still, and come back on movement.
  const revealControls = useCallback(() => {
    setControlsVisible(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused) setControlsVisible(false);
    }, 2500);
  }, []);
  useEffect(() => () => clearTimeout(hideTimer.current), []);

  const onKeyDown = (e) => {
    if (e.target.closest("input[type=range]") && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    const actions = {
      " ": togglePlay,
      k: togglePlay,
      j: () => seekBy(-10),
      l: () => seekBy(10),
      ArrowLeft: () => seekBy(-5),
      ArrowRight: () => seekBy(5),
      ArrowUp: () => changeVolume(videoRef.current.volume + 0.1),
      ArrowDown: () => changeVolume(videoRef.current.volume - 0.1),
      m: toggleMute,
      f: toggleFullscreen,
    };
    const action = actions[e.key] || actions[e.key.toLowerCase()];
    if (action) {
      e.preventDefault();
      action();
      revealControls();
    }
  };

  const updateBuffered = () => {
    const v = videoRef.current;
    if (v?.buffered.length) setBuffered(v.buffered.end(v.buffered.length - 1));
  };

  const progress = duration ? (current / duration) * 100 : 0;
  const bufferedPct = duration ? (buffered / duration) * 100 : 0;
  const showControls = controlsVisible || !playing;

  return (
    <div
      ref={containerRef}
      className={`player${showControls ? "" : " player--idle"}${fullscreen ? " player--fullscreen" : ""}`}
      onMouseMove={revealControls}
      onKeyDown={onKeyDown}
      tabIndex={0}
      aria-label="Video player. Press space to play or pause."
    >
      <video
        ref={videoRef}
        src={src}
        poster={poster || undefined}
        className="player__video"
        playsInline
        preload="metadata"
        onClick={togglePlay}
        onDoubleClick={toggleFullscreen}
        onPlay={() => {
          setPlaying(true);
          revealControls();
          if (!hasPlayed.current) {
            hasPlayed.current = true;
            onFirstPlay?.();
          }
        }}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(e) => setCurrent(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onDurationChange={(e) => setDuration(e.currentTarget.duration)}
        onProgress={updateBuffered}
        onVolumeChange={(e) => {
          setVolume(e.currentTarget.volume);
          setMuted(e.currentTarget.muted);
        }}
        onWaiting={() => setWaiting(true)}
        onPlaying={() => setWaiting(false)}
        onCanPlay={() => setWaiting(false)}
        onError={() => setError(true)}
      />

      {error && (
        <div className="player__overlay player__overlay--error">
          <Icon name="alert" size={36} />
          <p>This video can't be played right now.</p>
        </div>
      )}
      {waiting && !error && <span className="player__buffering" aria-label="Buffering" />}
      {!playing && !error && (
        <button
          className="player__big-play"
          onClick={() => {
            // This button disappears once playing, so move focus to the player
            // to keep the keyboard shortcuts working.
            containerRef.current?.focus();
            togglePlay();
          }}
          aria-label="Play"
        >
          <Icon name="play" size={34} filled />
        </button>
      )}

      <div className="player__controls">
        <div className="player__progress" style={{ "--progress": `${progress}%`, "--buffered": `${bufferedPct}%` }}>
          <input
            type="range"
            min={0}
            max={duration || 0}
            step="0.1"
            value={current}
            onChange={(e) => {
              videoRef.current.currentTime = Number(e.target.value);
              setCurrent(Number(e.target.value));
            }}
            aria-label="Seek"
            aria-valuetext={`${formatDuration(current)} of ${formatDuration(duration)}`}
          />
        </div>

        <div className="player__bar">
          <button className="player__btn" onClick={togglePlay} aria-label={playing ? "Pause (K)" : "Play (K)"}>
            <Icon name={playing ? "pause" : "play"} filled />
          </button>

          <div className="player__volume">
            <button className="player__btn" onClick={toggleMute} aria-label={muted ? "Unmute (M)" : "Mute (M)"}>
              <Icon name={muted || volume === 0 ? "mute" : "volume"} />
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step="0.05"
              value={muted ? 0 : volume}
              onChange={(e) => changeVolume(Number(e.target.value))}
              aria-label="Volume"
              style={{ "--level": `${(muted ? 0 : volume) * 100}%` }}
            />
          </div>

          <span className="player__time">
            {formatDuration(current)} / {formatDuration(duration)}
          </span>

          <span className="player__spacer" />

          <label className="player__speed">
            <span className="sr-only">Playback speed</span>
            <select
              value={speed}
              onChange={(e) => {
                const s = Number(e.target.value);
                videoRef.current.playbackRate = s;
                setSpeed(s);
              }}
            >
              {SPEEDS.map((s) => (
                <option key={s} value={s}>
                  {s === 1 ? "1x" : `${s}x`}
                </option>
              ))}
            </select>
          </label>

          <button className="player__btn" onClick={toggleFullscreen} aria-label={fullscreen ? "Exit full screen (F)" : "Full screen (F)"}>
            <Icon name={fullscreen ? "exitFullscreen" : "fullscreen"} />
          </button>
        </div>
      </div>
    </div>
  );
}
