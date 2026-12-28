import * as React from "react"
import { createRoot } from "react-dom/client"
import "./index.css"
const all = import.meta.glob("./demos/*.tsx", { eager: true }) as Record<string, { default: React.ComponentType }>
const q = new URLSearchParams(location.search)
if (q.get("dark")) document.documentElement.classList.add("dark")
const One = all[`./demos/${q.get("d")}.tsx`].default
createRoot(document.getElementById("app")!).render(<One />)
