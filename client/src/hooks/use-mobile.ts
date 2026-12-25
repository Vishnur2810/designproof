import { useSyncExternalStore } from "react"

const query = window.matchMedia("(max-width: 767px)")
const subscribe = (changed: () => void) => { query.addEventListener("change", changed); return () => query.removeEventListener("change", changed) }

export const useIsMobile = () => useSyncExternalStore(subscribe, () => query.matches)
