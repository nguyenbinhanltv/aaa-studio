// Capability: controls, the project's own settings and actions (docs/architecture/overview.md#project-api): its picture's
// quality and glow, a reduce-flash switch, its mixer's volumes and mute, the buttons of its Phòng tập. The project says
// what each control is and does; the Studio builds its element in the place named, registers its command, keeps its
// undo step and carries it in links. The Studio never reaches into the project's own page for them. Without this
// capability the Studio shows no such control and registers no such command.

/** Where the Studio puts a control: the Cảnh layer, the Phòng tập's browser (its "Trận đấu" row), the Âm thanh layer. */
export type ControlPlace = 'scene' | 'practice' | 'audio'

interface ControlBase {
  /** The element's id in the Studio's page, unique there (tests and the guide find a control by it). */
  id: string
  place: ControlPlace
  /** The element's tooltip, when its label says less than it does. */
  hint?: string
}

interface Commanded extends ControlBase {
  /** The Studio command that runs it: its id is public (keys, the palette, links), its title is how the palette lists
   *  it (Vietnamese, as the Studio speaks), its group the palette's heading. */
  command: { id: string; title: string; group: string }
  /** Undo: the history's name for the step; left out, the change is not undone. */
  undo?: string
}

/** A button that does something once (reset the fight); with `pressed`, also a mode it switches (aria-pressed). */
export interface ActionControl extends Commanded {
  kind: 'action'
  label: string
  /** The project's own key for it, shown as a hint. */
  key?: string
  run(): void
  pressed?(): boolean
}

/** On or off. `switch`: a button that shows its state (aria-pressed); `button`: a button whose label says what a press
 *  does; `check`: a checkbox. */
export interface ToggleControl extends Commanded {
  kind: 'toggle'
  look: 'switch' | 'button' | 'check'
  label: string | ((on: boolean) => string)
  get(): boolean
  set(on: boolean): void
  /** The link field that carries it (apps/studio/state.ts), when the Studio's links keep it. */
  link?: 'bloom'
}

/** One of a few values; a press steps to the next one. */
export interface ChoiceControl extends Commanded {
  kind: 'choice'
  options: { value: string; label: string }[]
  get(): string
  set(value: string): void
  link?: 'q'
}

/** A slider. It has no command: it is set by hand. */
export interface RangeControl extends ControlBase {
  kind: 'range'
  label: string
  min: number
  max: number
  step?: number
  get(): number
  set(value: number): void
  /** The value as the row shows it ("85%"). */
  /** Shown after the number, "%". */
  unit?: string
}

export type Control = ActionControl | ToggleControl | ChoiceControl | RangeControl

export interface ControlsCapability {
  list: Control[]
  /** A place's heading, when its controls sit under one (the Âm thanh layer's "Âm lượng"). */
  heading?: Partial<Record<ControlPlace, string>>
  /** A status line under a place's controls (the mixer's mode and slot count). */
  status?: Partial<Record<ControlPlace, () => string>>
  /** Calls `changed` whenever a control's value changes on the project's side (a key in the fight, the mixer); returns
   *  the way to stop. The Studio then reads every control again. */
  watch(changed: () => void): () => void
}
