import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ClockCounterClockwise,
  House,
  LockSimple,
  MagnifyingGlass,
} from '@phosphor-icons/react'
import { useState, type FormEvent } from 'react'
import { useFilesStore } from '../core/stores/files'
import { useSystemStore } from '../core/stores/system'

const PAGES = ['brixy://home', 'brixy://archive', 'brixy://messages', 'brixy://after']

export function BrowserApp({ initialUrl = 'brixy://home' }: { initialUrl?: string }) {
  const nodes = useFilesStore((state) => state.nodes)
  const discover = useSystemStore((state) => state.discover)
  const [history, setHistory] = useState([PAGES.includes(initialUrl) ? initialUrl : PAGES[0]])
  const [index, setIndex] = useState(0)
  const [address, setAddress] = useState(history[0])
  const url = history[index]

  const navigate = (next: string) => {
    const target = PAGES.includes(next) ? next : 'brixy://not-found'
    const nextHistory = [...history.slice(0, index + 1), target]
    setHistory(nextHistory)
    setIndex(nextHistory.length - 1)
    setAddress(target)
    if (target === 'brixy://archive') discover('archived-site')
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    navigate(address.trim().toLowerCase())
  }

  const page = (() => {
    if (url === 'brixy://home') return (
      <article className="browser-home">
        <p className="eyebrow">FOGDECK INTERNAL NETWORK</p>
        <h1>A tiny web, entirely indoors.</h1>
        <p className="lede">Four local pages share the same files, windows, and memories as your desktop. No trackers, no feeds, and absolutely no cookie banner.</p>
        <div className="browser-links">
          <button type="button" onClick={() => navigate('brixy://archive')}><BookOpen /><span><strong>Archive index</strong><small>Weather, music notes, and one stubborn folder</small></span><ArrowRight /></button>
          <button type="button" onClick={() => navigate('brixy://messages')}><ClockCounterClockwise /><span><strong>Message buffer</strong><small>Three local notes that never needed sending</small></span><ArrowRight /></button>
          <button type="button" onClick={() => navigate('brixy://after')}><House /><span><strong>After rain</strong><small>A small, good reason to keep a desk image</small></span><ArrowRight /></button>
        </div>
      </article>
    )
    if (url === 'brixy://archive') return (
      <article className="archive-page">
        <p className="eyebrow">ARCHIVE / INDEX 04</p>
        <h1>Pages kept because they still earn their shelf space.</h1>
        <table><tbody>
          <tr><th>weather.html</th><td>Last forecast: light rain, clearing by evening.</td><td>OK</td></tr>
          <tr><th>room.html</th><td>A single webcam frame of a cat stealing the chair.</td><td>STILL</td></tr>
          <tr><th>music.html</th><td>Track notes for Blue Room and Afterimage.</td><td>OK</td></tr>
          <tr><th>orchard/</th><td>Index checksum differs from directory checksum.</td><td>LOCKED</td></tr>
        </tbody></table>
        <p className="archive-foot">Archived locally at 18:42. The internet was not invited.</p>
      </article>
    )
    if (url === 'brixy://messages') return (
      <article className="messages-page">
        <p className="eyebrow">MESSAGE BUFFER / UNSENT</p>
        {[
          ['18:31', 'Leave the music running. The bass line finally stopped arguing with the rain.'],
          ['18:39', 'BRIXY remembered the layout. Apparently four windows counts as interior design.'],
          ['18:42', 'Back soon. Do not let Downloads establish a government.'],
        ].map(([time, message]) => <blockquote key={time}><time>{time}</time><p>{message}</p><span>NOT SENT</span></blockquote>)}
      </article>
    )
    if (url === 'brixy://after') {
      const image = Object.values(nodes).find((node) => node.id === 'picture-desk')
      return (
        <article className="after-page">
          <img src={image?.kind === 'file' ? image.assetUrl : ''} alt="A graphite desk beside a rain-marked window" width="1024" height="576" />
          <div><p className="eyebrow">PICTURES / DESK-AFTER-RAIN</p><h1>An ordinary image worth keeping.</h1><p>The rain stopped, the chair was pushed in, and the cup was still warm enough to negotiate with. BRIXY voted to keep it.</p></div>
        </article>
      )
    }
    return <article className="not-found"><strong>404</strong><h1>That address is outside the local map.</h1><p>This browser only opens brixy:// pages. It cannot proxy the web.</p></article>
  })()

  return (
    <div className="app browser-app">
      <div className="browser-toolbar">
        <button className="icon-button" type="button" aria-label="Back" disabled={index === 0} onClick={() => {
          const next = index - 1
          setIndex(next)
          setAddress(history[next])
        }}><ArrowLeft /></button>
        <button className="icon-button" type="button" aria-label="Forward" disabled={index === history.length - 1} onClick={() => {
          const next = index + 1
          setIndex(next)
          setAddress(history[next])
        }}><ArrowRight /></button>
        <button className="icon-button" type="button" aria-label="Home" onClick={() => navigate('brixy://home')}><House /></button>
        <form onSubmit={submit}>
          <LockSimple />
          <input name="local-address" autoComplete="off" spellCheck={false} aria-label="Local address" value={address} onChange={(event) => setAddress(event.target.value)} />
          <button type="submit" aria-label="Go"><MagnifyingGlass /></button>
        </form>
        <span className="offline-badge">LOCAL ONLY</span>
      </div>
      <div className="browser-viewport">{page}</div>
      <footer className="app-statusbar"><span>{url}</span><span>{PAGES.length} known pages</span></footer>
    </div>
  )
}
