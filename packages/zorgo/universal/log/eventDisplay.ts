export type EventDisplayConfig = {
  label: string
  color: "blue" | "green" | "red" | "gray"
}

export function getEventDisplay(name: string): EventDisplayConfig {
  const segment = name.split(".").at(-1) ?? name
  const label = segment.replace(/_/g, " ")
  return { label, color: "gray" }
}
