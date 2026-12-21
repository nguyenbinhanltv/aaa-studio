import type { StudioServices } from "../../../packages/project-api"
export let studio: StudioServices
export function connect(services:StudioServices) { studio=services }
