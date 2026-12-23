export type Pt = [number, number];

export type OpeningType = 'door' | 'window' | 'opening';
export type Side = 'start' | 'end';

/** A door, window or opening as stored in a room (position measured along wall `wall` from corner `from`). */
export interface Opening {
  id: number;
  type: OpeningType;
  wall: number;
  from: Side;
  pos: number;
  w: number;
  hinge?: Side;
  swing?: 'in' | 'out';
  h?: number;
  sill?: number;
  head?: number;
}

/** An opening resolved onto a wall of a room: t0 is the distance from the wall's start corner. Linked = from a neighbouring room. */
export interface LiveOpening {
  id: number | string;
  type: OpeningType;
  wall: number;
  t0: number;
  w: number;
  h?: number;
  sill?: number;
  head?: number;
  hinge?: Side;
  swing?: 'in' | 'out';
  linked?: boolean;
  fromRoom?: string;
}

/** Legacy (v1) door/window format, before polygon shapes. */
export interface LegacyOpening {
  wall: 'top' | 'right' | 'bottom' | 'left';
  pos: number;
  w: number;
  hinge?: Side;
  h?: number;
  sill?: number;
  head?: number;
}

export interface Room {
  shape: Pt[];
  w: number;
  h: number;
  ceiling: number;
  openings: Opening[];
  grid: number;
  showGrid: boolean;
  showClr: boolean;
  showDims: boolean;
  door?: LegacyOpening;
  win?: LegacyOpening;
}

export type Kind = 'bed' | 'wardrobe' | 'storage' | 'desk' | 'chair' | 'round' | 'rug' | 'box' | 'tv' | 'wall';
export type ClrSide = 'front' | 'back' | 'left' | 'right';

export interface Item {
  id: number;
  name: string;
  kind: Kind | string;
  w: number;
  d: number;
  h: number;
  z: number;
  x: number;
  y: number;
  rot: number;
  clr: number;
  clrSide?: ClrSide;
  clrLen?: number;
  color: string;
  /** Optional 3D model (glTF) for the 3D view. */
  model?: { url: string; scale?: number };
  /** Template items: the size follows from these parameters. */
  form?: Form;
}

export type FormValues = Record<string, number | string | boolean>;
export interface Form { t: string; v: FormValues }

/** A user-made item saved with the home. */
export interface MyItem { id: number; name: string; color: string; clr: number; form: Form }

export interface HomeRoom {
  id: number;
  name: string;
  x: number;
  y: number;
  room: Room;
  items: Item[];
}

export interface Home {
  name: string;
  rooms: HomeRoom[];
  library?: MyItem[];
}

export type ViewMode = 'plan' | 'wall' | 'both' | '3d';

export interface ViewSettings {
  wall: number;
  depth: string;
  mode: ViewMode;
  scope: 'room' | 'home';
  room: number | null;
  hideLeft?: boolean;
  hideRight?: boolean;
  collapsed?: Record<string, boolean>;
  /** 3D view wall display: full, cutaway (walls facing the camera fade), low, none */
  walls3d?: 'full' | 'cutaway' | 'low' | 'none';
}

export interface Edge {
  i: number;
  a: Pt;
  b: Pt;
  L: number;
  /** unit direction a→b */
  d: Pt;
  /** inward normal */
  n: Pt;
}

export type Layout = { room: Room; items: Item[] };
export type Layouts = Record<string, Layout>;
