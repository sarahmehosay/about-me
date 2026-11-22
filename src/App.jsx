import { useEffect, useState } from 'react'
import Cat from './components/Cat'
import Contact from './components/Contact'
import Dashboard from './components/Dashboard'
import Docs from './components/Docs'
import Education from './components/Education'
import Experience from './components/Experience'
import Hero from './components/Hero'
import Nav from './components/Nav'
import Projects from './components/Projects'
import Skills from './components/Skills'
import Tools from './components/Tools'
import useLiveProjects from './hooks/useLiveProjects'
import useProgress from './hooks/useProgress'
import {
  education, experience, featuredSkills, highlights, process, profile, projects, publications, skills, tools, traits, training,
} from './data/profile'

const DOCS = '#/docs'
const EXPLORABLE = ['home', 'dashboard', 'experience', 'skills', 'tools', 'projects', 'education']

const currentPage = () => (window.location.hash.startsWith(DOCS) ? 'docs' : 'home')

export default function App() {
  const [page, setPage] = useState(currentPage)
  const [activeSection, setActiveSection] = useState('home')   // the section the menu highlights (the cat reacts to it)
  const liveProjects = useLiveProjects(projects)
  const { progress, recordGame, markSeen, reset } = useProgress()
  const explorable = EXPLORABLE.filter((id) => id !== 'projects' || liveProjects?.length)
  const explorableKey = explorable.join()

  // Hash routing: "#/docs" shows the documentation page, anything else the profile.
  useEffect(() => {
    const onHash = () => setPage(currentPage())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  // After switching pages, jump to the requested section (e.g. "#skills") or the top.
  useEffect(() => {
    const id = window.location.hash.slice(1)
    const target = page === 'home' && id ? document.getElementById(id) : null
    if (target) target.scrollIntoView()
    else window.scrollTo(0, 0)
    document.title = page === 'docs' ? `Built with · ${profile.name}` : `${profile.name} · Full-Stack & GIS Developer`
  }, [page])

  // A section counts as explored once at least 40% of it has been on screen.
  useEffect(() => {
    if (page !== 'home' || typeof IntersectionObserver === 'undefined') return undefined
    const seen = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) markSeen(e.target.id)
    }, { threshold: 0.4 })
    for (const id of explorableKey.split(',')) {
      const el = document.getElementById(id)
      if (el) seen.observe(el)
    }
    return () => seen.disconnect()
  }, [page, explorableKey, markSeen])

  return (
    <>
      <Nav name={profile.name} page={page} docsHref={DOCS} onActiveChange={setActiveSection} hide={liveProjects?.length ? [] : ['projects']} />
      {page === 'docs' ? (
        <>
          <main><Docs /></main>
          <Contact contact={profile.contact} name={profile.name} docsHref={DOCS} />
        </>
      ) : (
        <>
          <main>
            <Hero profile={profile} highlights={highlights} publications={publications} best={progress.best} onGameEnd={recordGame} traits={traits}
              dashboard={<Dashboard skills={skills} experience={experience} progress={progress} total={explorable.length} onReset={reset} />} />
            <Experience experience={experience} publications={publications} steps={process} />
            <Skills featured={featuredSkills} skills={skills} />
            <Tools tools={tools} />
            <Projects projects={liveProjects} />
            <Education education={education} training={training} />
          </main>
          <Contact contact={profile.contact} name={profile.name} docsHref={DOCS} />
          <Cat section={activeSection} />
        </>
      )}
    </>
  )
}
