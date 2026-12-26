import { hydrateRoot } from "react-dom/client"

import "./styles.css"
import { Page } from "./page"

hydrateRoot(
  document.getElementById("app")!,
  <Page lang={document.documentElement.lang === "ar" ? "ar" : "en"} />
)
