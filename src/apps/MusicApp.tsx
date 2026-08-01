import {
  Pause,
  Play,
  Queue,
  SkipBack,
  SkipForward,
  SpeakerHigh,
  SpeakerSlash,
} from '@phosphor-icons/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { MusicPlayer } from '../components/ui/music-player'
import { recordEvent } from '../core/runtime'
import { useFilesStore } from '../core/stores/files'
import { useSystemStore } from '../core/stores/system'
import type { FileNode } from '../core/types'

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds)) return '0:00'
  return `${Math.floor(seconds / 60)}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`
}

export function MusicApp() {
  const nodes = useFilesStore((state) => state.nodes)
  const preferences = useSystemStore((state) => state.preferences)
  const patchPreferences = useSystemStore((state) => state.patchPreferences)
  const nowPlayingId = useSystemStore((state) => state.nowPlayingId)
  const setPlaying = useSystemStore((state) => state.setPlaying)
  const tracks = useMemo(() => Object.values(nodes).filter((node): node is FileNode =>
    node.kind === 'file' && node.mimeType.startsWith('audio/') && Boolean(node.assetUrl) && !node.deletedAt,
  ).filter((track, index, all) => all.findIndex((item) => item.assetUrl === track.assetUrl) === index), [nodes])
  const [index, setIndex] = useState(() => Math.max(0, tracks.findIndex((track) => track.id === nowPlayingId)))
  const [playing, setIsPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(0.72)
  const audio = useRef<HTMLAudioElement>(null)
  const autoplayNext = useRef(false)
  const track = tracks[index]

  useEffect(() => {
    if (audio.current) audio.current.volume = volume
  }, [volume])

  useEffect(() => {
    if (!autoplayNext.current || !audio.current || !track) return
    autoplayNext.current = false
    void audio.current.play().then(() => {
      setIsPlaying(true)
      setPlaying(track.id)
      recordEvent({ type: 'music.started', nodeId: track.id })
    }).catch(() => setIsPlaying(false))
  }, [setPlaying, track])

  const play = async () => {
    if (!audio.current || !track) return
    patchPreferences({ sound: true })
    try {
      await audio.current.play()
      setIsPlaying(true)
      setPlaying(track.id)
      recordEvent({ type: 'music.started', nodeId: track.id })
    } catch {
      setIsPlaying(false)
    }
  }

  const pause = () => {
    audio.current?.pause()
    setIsPlaying(false)
  }

  const choose = (next: number, autoplay = true) => {
    if (!tracks.length) return
    autoplayNext.current = autoplay
    setIndex((next + tracks.length) % tracks.length)
    setProgress(0)
    setIsPlaying(false)
  }

  return (
    <div className="app music-app">
      <section className="album-stage">
        <MusicPlayer
          coverArt="/assets/world/desk-after-rain.png"
          label={track?.name.replace(/\.wav$/i, '') ?? 'No track'}
          playing={playing}
          onToggle={playing ? pause : play}
        />
        <div className="track-title">
          <p className="eyebrow">NOW PLAYING / LOCAL AUDIO</p>
          <h2>{track?.name.replace(/\.wav$/i, '') ?? 'No track'}</h2>
          <p>Fogdeck archive recordings</p>
        </div>
      </section>
      <section className="transport">
        <audio
          ref={audio}
          src={track?.assetUrl}
          onTimeUpdate={(event) => setProgress(event.currentTarget.currentTime)}
          onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
          onEnded={() => choose(index + 1)}
        />
        <input
          className="seek"
          name="track-position"
          type="range"
          min="0"
          max={duration || 1}
          step="0.01"
          value={progress}
          aria-label="Track position"
          onChange={(event) => {
            const value = Number(event.target.value)
            setProgress(value)
            if (audio.current) audio.current.currentTime = value
          }}
        />
        <div className="time-row"><span>{formatTime(progress)}</span><span>{formatTime(duration)}</span></div>
        <div className="transport-buttons">
          <button type="button" aria-label="Previous track" onClick={() => choose(index - 1)}><SkipBack weight="fill" /></button>
          <button type="button" className="play-button" aria-label={playing ? 'Pause' : 'Play'} onClick={playing ? pause : play}>
            {playing ? <Pause weight="fill" /> : <Play weight="fill" />}
          </button>
          <button type="button" aria-label="Next track" onClick={() => choose(index + 1)}><SkipForward weight="fill" /></button>
        </div>
        <label className="volume-control">
          {preferences.sound ? <SpeakerHigh /> : <SpeakerSlash />}
          <span className="sr-only">Volume</span>
          <input name="volume" type="range" min="0" max="1" step="0.01" value={volume} onChange={(event) => setVolume(Number(event.target.value))} />
        </label>
      </section>
      <section className="queue-panel">
        <header><span><Queue />QUEUE</span><small>{tracks.length} TRACKS</small></header>
        {tracks.map((item, trackIndex) => (
          <button type="button" key={item.id} className={trackIndex === index ? 'active' : ''} onClick={() => choose(trackIndex, false)}>
            <span>{String(trackIndex + 1).padStart(2, '0')}</span>
            <strong>{item.name.replace(/\.wav$/i, '')}</strong>
            <small>{item.size ? `${Math.max(1, Math.round(item.size / 1024))} KB` : 'WAV'}</small>
          </button>
        ))}
      </section>
    </div>
  )
}
