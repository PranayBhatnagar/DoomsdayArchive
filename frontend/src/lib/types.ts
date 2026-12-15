export type MediaType = 'MOVIE' | 'SERIES' | 'SPECIAL'

export interface TitleBrief {
  slug: string
  title: string
  poster: string | null
  order: number
  timelineDate: string
  mediaType: MediaType
  phase: number
}

export interface Title extends TitleBrief {
  overview: string
  saga: string
  timelineYear: number
  releaseYear: number | null
  releaseDate?: string | null
  runtime: number
  rating: number | null
  featuredCharacters: string[]
  story: string[]
  whenItTakesPlace: string[]
  mainCharacters: string[]
  creditScenes: { label: string; text: string }[]
  watch: { label: string; url: string }[]
  seoDescription?: string
}

export interface CharacterBrief { slug: string; name: string; thumb?: string | null; portrait?: string | null; realName?: string | null; affiliation?: string; status?: string }

export interface TitleDetail extends Title {
  cast: CharacterBrief[]
  prev: TitleBrief | null
  next: TitleBrief | null
  guides: { slug: string; title: string }[]
}

export interface Character {
  slug: string
  name: string
  realName: string | null
  affiliation: string
  status: 'ALIVE' | 'DECEASED' | string
  bio: string
  story: string[]
  powers: string[]
  appearances: string[]
  appearsWith: string[]
  portrait: string | null
  thumb: string | null
}

export interface CharacterDetail extends Character {
  appearanceTitles: (TitleBrief & { overview: string })[]
  allies: CharacterBrief[]
}

export interface ConstellationNode { slug: string; name: string; affiliation: string; status: string; thumb: string | null; appearances: number; position: [number, number, number] }
export interface Constellation { nodes: ConstellationNode[]; edges: { a: string; b: string; weight: number }[]; clusters: { name: string; size: number; position: [number, number, number] }[] }

export interface Guide { slug: string; title: string; heading?: string; summary?: string; description: string; intro: string[]; items: string[]; extraNotes: string[]; count?: number }
export interface GuideDetail extends Guide { titles: (TitleBrief & { runtime: number; overview: string })[] }
export interface Guides { groups: { name: string; guides: string[]; otherLinks?: { title: string; meta?: string; description: string; href: string }[] }[]; guides: Guide[] }

export interface Verdict {
  name: string | null
  watched: number
  total: number
  percent: number
  rank: string
  judgement: string
  taunt: string
  hoursWatched: number
  hoursRemaining: number
  allegiance: string | null
  doomsdayReadiness: number
  doomsdayTitles: string[]
  bySaga: { saga: string; watched: number; total: number }[]
  byPhase: { phase: string; watched: number; total: number }[]
  nextMandate: { slug: string; title: string } | null
  decreeNumber: string
}

export interface PlanDay { date: string; minutes: number; items: { slug: string; title: string; minutes: number; part: 'full' | 'start' | 'continue' | 'finish'; mediaType: MediaType }[] }
export interface Plan { totalMinutes: number; titleCount: number; days: PlanDay[]; dayCount: number; finishDate: string }

export interface SearchHit { kind: 'title' | 'character' | 'guide' | 'page'; slug: string; label: string; sub?: string | null; image?: string | null; href: string }

// Loosely-typed content blobs (shape documented in backend/app/data/_report.md)
export type Json = Record<string, unknown>
