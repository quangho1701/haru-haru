"use client"
import HaruProvider, { useHaru } from "./store"
import { Nav, Today, Course, Practice, Notebook } from "./home"
import { ReviewHub } from "./review-hub"
import Session from "./session"
import Modals from "./modals"
function Views() {
  const { run, tab, ready } = useHaru()
  return (
    <div inert={!ready} aria-busy={!ready} className="application">
      {run ? (
        <Session key={run.seed} run={run} />
      ) : (
        <>
          <Nav />
          {tab === "course" ? (
            <Course />
          ) : tab === "review" ? (
            <ReviewHub />
          ) : tab === "practice" ? (
            <Practice />
          ) : tab === "notebook" ? (
            <Notebook />
          ) : (
            <Today />
          )}
        </>
      )}
      <Modals />
    </div>
  )
}
export default function App({ account }: { account: string }) {
  return (
    <HaruProvider account={account}>
      <Views />
    </HaruProvider>
  )
}
