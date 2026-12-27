--!strict
-- The arithmetic of a fight, with nothing of Roblox in it, so tests can hold it to its word.
local Config = require(script.Parent.Config)

local Rules = {}

function Rules.elementOf(stroke: string, used: string): string
	return Config.HOME[stroke] or used
end

function Rules.move(stroke: string, stance: string, used: string): Config.Move
	local id = if stroke == "down" then "down." .. used else stroke .. "." .. stance
	return Config.MOVES[id] or Config.MOVES["tap.still"]
end

-- Two forces meet: the share of itself each keeps. 0 is spent.
function Rules.meet(elA: string, a: number, elB: string, b: number): (number, number)
	local C = Config.CLASH
	local fa = a * C.mass[elA] * (C.beats[elA .. ">" .. elB] or 1)
	local fb = b * C.mass[elB] * (C.beats[elB .. ">" .. elA] or 1)
	if fa >= fb * C.even then
		return math.max(C.least, 1 - fb / fa), 0
	elseif fb >= fa * C.even then
		return 0, math.max(C.least, 1 - fa / fb)
	end
	return 0, 0
end

function Rules.pairKey(a: string, b: string): string
	return if a < b then a .. "+" .. b else b .. "+" .. a
end
function Rules.pair(a: string?, b: string): Config.Pair?
	if not a or a == b then
		return nil
	end
	return Config.PAIRS[Rules.pairKey(a, b)]
end

-- s to gather, s to rest, breath. `again`: how many times running this move was made. `other`: another element than the last.
function Rules.tempo(mv: Config.Move, swing: number, again: number, other: boolean, winded: boolean): (number, number, number)
	local T = Config.TEMPO
	local t = (T :: any)[mv.heft]
	local S = if swing >= 0 then Config.SWING.hard else Config.SWING.quick
	local k = math.abs(swing)
	local slow = if winded then T.windedSlow else 1
	local breath = t.breath * (1 + S.breath * k)
	if again > 0 then
		breath *= math.min(3, T.again + 0.5 * (again - 1))
	elseif other then
		breath *= T.mix
	end
	return t.wind * (1 + S.wind * k) * slow, t.rest * slow, breath
end
function Rules.harm(mv: Config.Move, swing: number, rank: number): number
	local S = if swing >= 0 then Config.SWING.hard else Config.SWING.quick
	return mv.dmg * (1 + S.dmg * math.abs(swing)) * Config.POWER.worth[rank]
end
function Rules.size(rank: number): number
	return Config.POWER.worth[rank] ^ Config.POWER.size
end
function Rules.power(gain: number): number
	local rank = 1
	for i, at in Config.POWER.at do
		if gain >= at then
			rank = i
		end
	end
	return rank
end

-- What somebody has earned -> the name of it, and how far on to the next.
function Rules.rank(xp: number): (string, number, number)
	local R = Config.RANKS
	for i = #R, 1, -1 do
		if xp >= R[i].at then
			local nxt = R[i + 1]
			return R[i].name, i, if nxt then (xp - R[i].at) / (nxt.at - R[i].at) else 1
		end
	end
	return R[1].name, 1, 0
end

-- Nearest approach of two things that moved this step. p: where they are now, d: how they moved.
function Rules.gap(pa: Vector3, da: Vector3, pb: Vector3, db: Vector3): number
	local a, b = pa - pb, da - db
	local l = b:Dot(b)
	local k = if l > 0 then math.clamp(a:Dot(b) / l, 0, 1) else 0
	return (a - b * k).Magnitude
end
-- How far point p is from the way walked from a to b.
function Rules.toLine(p: Vector3, a: Vector3, b: Vector3): number
	local d = b - a
	local l = d:Dot(d)
	local k = if l > 0 then math.clamp((p - a):Dot(d) / l, 0, 1) else 0
	return (p - a - d * k).Magnitude
end

return Rules
