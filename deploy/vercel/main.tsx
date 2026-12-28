import { createRoot } from "react-dom/client"
import App from "@/app/app"
import { DeviceProvider } from "@/app/speech/device"
import "@/app/globals.css"

// Only a URL fragment carries the private pairing code. Remove it before
// mounting the router. Never put a code in a query string or localStorage.
const pairing = location.hash.startsWith("#pair/") ? location.hash.slice(6) : ""
if (location.hash.startsWith("#pair/")) history.replaceState(null, "", "/#practice")
createRoot(document.getElementById("root")!).render(
  <DeviceProvider initialCode={pairing}>
    <App account="" />
  </DeviceProvider>,
)
