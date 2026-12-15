import { lazy, Suspense, useEffect, useState } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { DoomsdayBar, Footer, Nav } from './components/Chrome'
import { Summon } from './components/Summon'
import { RuneCursor, WarRoomHum } from './components/Ambience'
import { Boot } from './components/Boot'
import { Loading } from './components/ui'
import { useArchive } from './lib/store'
import { prefetch } from './lib/api'

const ArcaneBackground = lazy(() => import('./three/ArcaneBackground'))
const Home = lazy(() => import('./pages/Home'))
const TitlePage = lazy(() => import('./pages/TitlePage'))
const Characters = lazy(() => import('./pages/Characters'))
const CharacterPage = lazy(() => import('./pages/CharacterPage'))
const Guides = lazy(() => import('./pages/Guides'))
const GuidePage = lazy(() => import('./pages/GuidePage'))
const Doom = lazy(() => import('./pages/Doom'))
const Verdict = lazy(() => import('./pages/Verdict'))
const Planner = lazy(() => import('./pages/Planner'))
const Stones = lazy(() => import('./pages/Stones'))
const Events = lazy(() => import('./pages/Events'))
const Theories = lazy(() => import('./pages/Theories'))
const Quiz = lazy(() => import('./pages/Quiz'))
const Comics = lazy(() => import('./pages/Comics'))
const Shop = lazy(() => import('./pages/Shop'))
const NotFound = lazy(() => import('./pages/NotFound'))

/** Pages that bring their own full 3D stage; the ambient background is skipped there to save GPU. */
const OWN_STAGE = [/^\/$/, /^\/characters$/, /^\/stones$/, /^\/doom$/]

export default function App() {
  const loc = useLocation()
  const [summon, setSummon] = useState(false)
  const pull = useArchive((s) => s.pull)

  useEffect(() => { void pull(); prefetch('/titles'); prefetch('/doom') }, [pull])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSummon((s) => !s) }
      if (e.key === '/' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) { e.preventDefault(); setSummon(true) }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior }) }, [loc.pathname])

  const ownStage = OWN_STAGE.some((r) => r.test(loc.pathname))

  return (
    <>
      <a href="#main" className="skip-link">Skip to content</a>
      <Boot />
      <WarRoomHum />
      <RuneCursor />
      {!ownStage && <Suspense fallback={null}><ArcaneBackground /></Suspense>}
      <div className="vignette" aria-hidden />
      <div className="scanlines" aria-hidden />
      <DoomsdayBar />
      <Nav onSummon={() => setSummon(true)} />
      <Summon open={summon} onClose={() => setSummon(false)} />
      <div className="shell">
        <main id="main" className="main" tabIndex={-1}>
          <AnimatePresence mode="wait">
            <motion.div key={loc.pathname} initial={{ opacity: 0, filter: 'blur(10px)' }} animate={{ opacity: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, filter: 'blur(10px)' }} transition={{ duration: 0.35 }}>
              <Suspense fallback={<Loading />}>
                <Routes location={loc}>
                  <Route path="/" element={<Home />} />
                  <Route path="/timeline" element={<Home />} />
                  <Route path="/title/:slug" element={<TitlePage />} />
                  <Route path="/movies/:slug" element={<TitlePage />} />
                  <Route path="/characters" element={<Characters />} />
                  <Route path="/characters/:slug" element={<CharacterPage />} />
                  <Route path="/guides" element={<Guides />} />
                  <Route path="/guides/:slug" element={<GuidePage />} />
                  <Route path="/doom" element={<Doom />} />
                  <Route path="/doctor-doom" element={<Doom />} />
                  <Route path="/verdict" element={<Verdict />} />
                  <Route path="/planner" element={<Planner />} />
                  <Route path="/stones" element={<Stones />} />
                  <Route path="/infinity-stones" element={<Stones />} />
                  <Route path="/events" element={<Events />} />
                  <Route path="/theories" element={<Theories />} />
                  <Route path="/fan-theories" element={<Theories />} />
                  <Route path="/quiz" element={<Quiz />} />
                  <Route path="/comics" element={<Comics />} />
                  <Route path="/shop" element={<Shop />} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Suspense>
            </motion.div>
          </AnimatePresence>
        </main>
        <Footer />
      </div>
    </>
  )
}
