--!strict
-- Every number worth tuning, in one place. Studs and seconds. A character stands 5 studs tall.
-- What a move is, and how strong, comes from the web game's src/data/training.js, turned into studs (about 2.8 to its metre).

export type Element = "fire" | "earth" | "water" | "air"
export type Stroke = "tap" | "up" | "side" | "circle" | "down"
export type Stance = "still" | "toward" | "back"
export type Heft = "light" | "mid" | "heavy"
export type Move = {
	id: string,
	name: string,
	el: Element,
	kind: "shot" | "wave" | "sweep" | "rush" | "cone" | "wall" | "mist" | "whirl" | "guard" | "fall" | "through",
	heft: Heft,
	dmg: number,
	speed: number?,
	r: number?,
	len: number?,
	wide: number?,
	secs: number?,
	reach: number?,
	angle: number?, -- degrees to each side
	push: number?,
	up: number?,
	n: number?,
	arc: number?, -- how high a thrown thing starts out
	past: boolean?, -- goes by them and stops behind
	hop: number?, -- the caster leaps back this fast
	burn: number?,
	soak: number?,
	slow: number?,
	fells: number?, -- seconds on their back
	stun: number?,
}

local Config = {}

Config.Title = "ELEMENTAL"
Config.SaveName = "Wielders_v1"

Config.ELEMENTS = { "fire", "earth", "water", "air" } :: { Element }
-- The way your thumb goes is the way the element goes. Down belongs to whichever element you used last.
Config.HOME = { tap = "fire", up = "earth", side = "water", circle = "air" } :: { [string]: Element }

Config.LOOK = {
	fire = { name = "Fire", sign = "🔥", main = Color3.fromRGB(255, 122, 36), light = Color3.fromRGB(255, 214, 120), dark = Color3.fromRGB(150, 38, 16) },
	earth = { name = "Earth", sign = "⛰️", main = Color3.fromRGB(150, 120, 86), light = Color3.fromRGB(214, 184, 138), dark = Color3.fromRGB(84, 68, 54) },
	water = { name = "Water", sign = "💧", main = Color3.fromRGB(66, 176, 248), light = Color3.fromRGB(176, 230, 255), dark = Color3.fromRGB(20, 72, 140) },
	air = { name = "Air", sign = "🌀", main = Color3.fromRGB(206, 236, 226), light = Color3.fromRGB(255, 255, 255), dark = Color3.fromRGB(130, 172, 168) },
}

Config.MOVES = {
	["tap.still"] = { id = "tap.still", name = "Fireball", el = "fire", kind = "shot", heft = "light", dmg = 10, speed = 84, r = 1.5, burn = 1, push = 14 },
	["tap.toward"] = { id = "tap.toward", name = "Flame Dash", el = "fire", kind = "rush", heft = "mid", dmg = 14, speed = 82, secs = 0.36, r = 5, burn = 2, push = 34 },
	["tap.back"] = { id = "tap.back", name = "Backdraft", el = "fire", kind = "cone", heft = "mid", dmg = 13, reach = 19, angle = 50, push = 52, hop = 44, burn = 1.5 },
	["up.still"] = { id = "up.still", name = "Boulder", el = "earth", kind = "shot", heft = "heavy", dmg = 22, speed = 62, r = 2.8, arc = 26, push = 46 },
	["up.toward"] = { id = "up.toward", name = "Fissure", el = "earth", kind = "wave", heft = "mid", dmg = 16, speed = 72, len = 64, wide = 4, up = 58 },
	["up.back"] = { id = "up.back", name = "Stone Wall", el = "earth", kind = "wall", heft = "mid", dmg = 0, secs = 12, wide = 15 },
	["side.still"] = { id = "side.still", name = "Water Whip", el = "water", kind = "sweep", heft = "light", dmg = 11, reach = 26, angle = 62, soak = 5, push = 20 },
	["side.toward"] = { id = "side.toward", name = "Wave Ride", el = "water", kind = "rush", heft = "mid", dmg = 14, speed = 66, secs = 0.55, r = 6, soak = 5, push = 48 },
	["side.back"] = { id = "side.back", name = "Mist Veil", el = "water", kind = "mist", heft = "mid", dmg = 0, secs = 5, r = 12 },
	["circle.still"] = { id = "circle.still", name = "Whirlwind", el = "air", kind = "whirl", heft = "mid", dmg = 12, speed = 34, secs = 2.6, r = 5.5, up = 62 },
	["circle.toward"] = { id = "circle.toward", name = "Rush Past", el = "air", kind = "rush", heft = "light", dmg = 11, speed = 96, secs = 0.34, r = 5.5, past = true, stun = 0.6 },
	["circle.back"] = { id = "circle.back", name = "Deflect", el = "air", kind = "guard", heft = "light", dmg = 4, secs = 1.1, r = 9, push = 40 },
	["down.fire"] = { id = "down.fire", name = "Meteor", el = "fire", kind = "fall", heft = "heavy", dmg = 23, r = 9, burn = 2, fells = 0.7, push = 40 },
	["down.earth"] = { id = "down.earth", name = "Falling Stones", el = "earth", kind = "fall", heft = "mid", dmg = 8, n = 3, r = 5.5, slow = 1.5 },
	["down.water"] = { id = "down.water", name = "Waterfall", el = "water", kind = "fall", heft = "mid", dmg = 15, r = 7.5, soak = 5, push = 44 },
	["down.air"] = { id = "down.air", name = "Downburst", el = "air", kind = "fall", heft = "mid", dmg = 13, r = 10, fells = 0.8 },
} :: { [string]: Move }

-- Your own stone wall in front of you, and then another move: the two are one.
Config.THROUGH = {
	fire = { id = "wall.fire", name = "Molten Wall", el = "fire", kind = "through", heft = "mid", dmg = 24, speed = 60, r = 5, burn = 3, push = 50 },
	earth = { id = "wall.earth", name = "Battering Wall", el = "earth", kind = "through", heft = "mid", dmg = 26, speed = 52, r = 7, fells = 0.8, push = 60 },
	water = { id = "wall.water", name = "Split Wall", el = "water", kind = "through", heft = "mid", dmg = 24, speed = 64, r = 5.5, soak = 5, push = 50 },
	air = { id = "wall.air", name = "Shard Storm", el = "air", kind = "through", heft = "mid", dmg = 7, n = 6, speed = 92, r = 1.4, push = 12 },
} :: { [string]: Move }
Config.THROUGH_REACH = 15

-- A move, then a hit with a different element within MARK seconds: they react.
Config.MARK = 5
export type Pair = { name: string, dmg: number, color: Color3, freeze: number?, r: number?, up: number?, zone: number?, dps: number?, stun: number?, slow: number?, push: number?, finish: string, finishDmg: number, finishUp: number? }
Config.PAIRS = {
	["air+water"] = { name = "Freeze", dmg = 6, freeze = 2, color = Color3.fromRGB(170, 236, 255), finish = "Shatter", finishDmg = 17 },
	["air+fire"] = { name = "Firestorm", dmg = 14, r = 10, up = 58, color = Color3.fromRGB(255, 150, 60), finish = "Fire Tornado", finishDmg = 17, finishUp = 70 },
	["earth+fire"] = { name = "Lava", dmg = 6, zone = 3.2, r = 7, dps = 11, color = Color3.fromRGB(255, 92, 20), finish = "Eruption", finishDmg = 17, finishUp = 64 },
	["fire+water"] = { name = "Steam", dmg = 7, stun = 1.1, color = Color3.fromRGB(232, 240, 244), finish = "Scalding Rain", finishDmg = 15 },
	["earth+water"] = { name = "Mud", dmg = 5, slow = 3.4, color = Color3.fromRGB(122, 88, 58), finish = "Swallowed", finishDmg = 16 },
	["air+earth"] = { name = "Sandstorm", dmg = 8, r = 11, stun = 0.7, push = 44, color = Color3.fromRGB(224, 190, 128), finish = "Buried", finishDmg = 16 },
} :: { [string]: Pair }
Config.FINISH_SECS = 3
Config.PAIR_REST = 2.6 -- nobody can be taken hold of again for this long

-- What a move takes: s to gather it, s of rest after, breath out of 100.
Config.TEMPO = {
	light = { wind = 0.14, rest = 0.42, breath = 15 },
	mid = { wind = 0.24, rest = 0.56, breath = 21 },
	heavy = { wind = 0.42, rest = 0.78, breath = 30 },
	back = 20, -- breath a second
	again = 1.5, -- the same move again within 3 s costs this much more
	againSecs = 3,
	mix = 0.85, -- a different element costs less
	windedSlow = 1.7, -- out of breath: everything takes this much longer...
	windedUntil = 35, -- ...until this much is back
	answer = 30, -- breath that comes back for stopping a blow
	buffer = 0.7, -- a stroke made while resting is kept this long
	breaks = 9, -- harm that knocks a move out of their hands
}
-- How you swing: drawn slowly is harder, flicked is quicker. The most either way.
Config.SWING = { hard = { dmg = 0.3, wind = 0.45, breath = 0.22 }, quick = { dmg = -0.24, wind = -0.35, breath = -0.22 } }

-- One move meeting another: harm x mass x beats. Within `even`, both are spent.
Config.CLASH = {
	mass = { earth = 1.6, water = 1.2, fire = 1, air = 0.8 } :: { [string]: number },
	beats = { ["water>fire"] = 1.8, ["earth>water"] = 1.3, ["air>fire"] = 1.2, ["air>earth"] = 0.8 } :: { [string]: number },
	even = 1.25,
	least = 0.4,
	wall = 60, -- what a stone wall takes before it falls
}

Config.HEALTH = 100
Config.TOLL = 0.62 -- the share of a move's harm that a blow takes off the bar. One number makes rounds longer or shorter.
Config.BURN = { dps = 5 }
Config.POWER = { at = { 0, 50, 125 }, taken = 0.5, worth = { 1, 1.18, 1.4 }, size = 0.5 }

export type Great = { name: string, says: string, speed: number, touch: number, touchR: number, r: number, dmg: number, up: number, push: number, stays: number, staysR: number }
Config.GREAT = {
	need = 100,
	dealt = 0.85, -- per point taken off a bar
	taken = 0.55,
	clock = 0.7, -- a second, in the ring
	rise = 0.8,
	most = 5,
	breaks = 20, -- struck this hard while you lead it, you lose it
	reach = 30,
	fire = { name = "Second Sun", says = "A sun of your own", speed = 30, touch = 5, touchR = 8, r = 17, dmg = 44, up = 46, push = 60, stays = 8, staysR = 12 },
	earth = { name = "The Mountain's Hand", says = "A hand of stone as big as a house", speed = 38, touch = 9, touchR = 8, r = 15, dmg = 46, up = 60, push = 50, stays = 10, staysR = 0 },
	water = { name = "The River Wakes", says = "A serpent of water", speed = 44, touch = 6, touchR = 7, r = 16, dmg = 40, up = 40, push = 74, stays = 8, staysR = 18 },
	air = { name = "The Walking Storm", says = "It takes up everything that lies loose", speed = 32, touch = 5, touchR = 11, r = 18, dmg = 38, up = 78, push = 70, stays = 7, staysR = 7 },
}

Config.RING = { r = 62, floor = 0, gate = Vector3.new(0, 0, 78), golem = Vector3.new(0, 0, 100), start = Vector3.new(0, 4, 122) }
Config.WALK = 21
Config.JUMP = 9
Config.LOCK = 95 -- studs
Config.SHIELD = 2.5 -- s nobody can hurt you after you come back
Config.BACK = 3 -- s before you come back

Config.ROUND = { secs = 180, first = 10, pause = 9, fighters = 6 }
Config.BOTS = {
	names = { fire = "Ember", earth = "Stone", water = "Tide", air = "Gale" },
	more = { "Ash", "Flint", "Brook", "Wisp", "Cinder", "Slate", "Rill", "Zephyr" },
	-- 1 for somebody new, 3 for somebody good. every: s between moves. aim: how well. guard: how often a shot is answered.
	skill = {
		{ every = 2.3, dmg = 0.6, aim = 0.35, guard = 0.08, pair = 0.15, great = 0 },
		{ every = 1.8, dmg = 0.72, aim = 0.7, guard = 0.3, pair = 0.45, great = 6 },
		{ every = 1.15, dmg = 0.9, aim = 1, guard = 0.55, pair = 0.8, great = 2 },
	},
}

-- What you keep. Nothing here makes you stronger: ranks are to be seen.
Config.RANKS = {
	{ at = 0, name = "Novice" },
	{ at = 60, name = "Kindled" },
	{ at = 250, name = "Adept" },
	{ at = 700, name = "Wielder" },
	{ at = 1600, name = "Stormborn" },
	{ at = 3500, name = "Master" },
	{ at = 8000, name = "Legend" },
}
Config.XP = { hit = 1, pair = 3, ko = 10, answer = 2, win = 40 }

return Config
