"use client"

import { useState } from "react"
import { ChevronDown, Lightbulb } from "lucide-react"
import type { Line } from "@/course/model"
import { explainGreeting, vietnamese, type Assembly, type Term } from "@/course/greetings"
import { useHaru } from "./store"
import { Speaker } from "./bits"

export function Terms({ terms }: { terms: Term[] }) {
  const { reading } = useHaru()
  return (
    <div className="g-terms">
      {terms.map(([line, meaning, note, color], i) => (
        <div key={line[0] + i} className="g-term">
          <Speaker line={line} />
          <div className="g-part">
            <b lang="ko" className={color ? "g-" + color : ""}>
              {line[1]}
            </b>
            {reading(line) && line[3] && <small>{line[3]}</small>}
          </div>
          <div className="g-gloss">
            <strong>{meaning}</strong>
            {note && <p>{note}</p>}
          </div>
        </div>
      ))}
    </div>
  )
}

export function Breakdown({ line, assembly }: { line: Line; assembly?: Assembly }) {
  const { log } = useHaru()
  const vi = vietnamese(log)
  const [open, show] = useState(false)
  const explanation = explainGreeting(line, log, assembly)
  if (!explanation) return null
  return (
    <div className="g-breakdown" lang={vi ? "vi" : "en"}>
      <button type="button" className="text-link" aria-expanded={open} onClick={() => show(!open)}>
        <ChevronDown size={16} />
        {vi ? "Nghe và hiểu từng phần" : "Hear what each part means"}
      </button>
      {open && (
        <div>
          <Terms terms={explanation.terms} />
          {!assembly && (
            <div className="g-rule">
              <Lightbulb size={17} />
              <p>{explanation.rule}</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
