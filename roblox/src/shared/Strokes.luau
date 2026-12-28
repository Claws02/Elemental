--!strict
-- What a thumb, a mouse or a stick drew: a tap, a stroke up, down or across, or a circle. Pure, so tests can draw at it.
-- It always answers: a scrappy stroke is whatever it is nearest to. (From the web game's src/training/Motions.js.)
local Strokes = {}

export type Point = { x: number, y: number }

local TAP = 20 -- px: moved less than this is a tap
local STEP = 9 -- px between the points the turning is measured at
local TURN = 3.5 -- radians turned in all to be a circle
local CLOSED = 0.62 -- with its ends no further apart than this share of the path

local function far(a: Point, b: Point): number
	return math.sqrt((a.x - b.x) ^ 2 + (a.y - b.y) ^ 2)
end
local function round(a: number): number
	return math.atan2(math.sin(a), math.cos(a))
end

-- y grows downward, as on the screen. `scale`: how many px a small phone's px is here.
function Strokes.read(points: { Point }, scale: number?): string
	local k = scale or 1
	local first = points[1]
	if not first then
		return "tap"
	end
	local kept: { Point } = { first }
	local reach = 0
	for _, q in points do
		reach = math.max(reach, far(q, first))
		if far(q, kept[#kept]) >= STEP * k then
			table.insert(kept, q)
		end
	end
	if reach < TAP * k then
		return "tap"
	end
	local turn, len = 0, 0
	local was: number? = nil
	for i = 2, #kept do
		local a = math.atan2(kept[i].y - kept[i - 1].y, kept[i].x - kept[i - 1].x)
		len += far(kept[i], kept[i - 1])
		if was then
			turn += round(a - was)
		end
		was = a
	end
	local last = points[#points]
	local x, y = last.x - first.x, last.y - first.y
	if math.abs(turn) > TURN and math.sqrt(x * x + y * y) < CLOSED * len then
		return "circle"
	end
	if math.abs(y) > math.abs(x) then
		return if y < 0 then "up" else "down"
	end
	return "side"
end

-- Which side it came from: -1 left to right 1. For a circle, which way round it went.
function Strokes.side(points: { Point }, stroke: string): number
	local first, last = points[1], points[#points]
	if not first or stroke == "tap" then
		return 0
	end
	if stroke == "circle" then
		local turn = 0
		for i = 3, #points do
			local a, b, c = points[i - 2], points[i - 1], points[i]
			turn += (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x)
		end
		return if turn >= 0 then 1 else -1
	end
	local x, y = last.x - first.x, last.y - first.y
	local l = math.max(1, math.sqrt(x * x + y * y))
	return math.clamp(x / l, -1, 1)
end

-- How it was swung: 1 is drawn slowly (hard), -1 is flicked (quick), 0 is ordinary.
function Strokes.swing(points: { Point }, secs: number, stroke: string, scale: number?): number
	if stroke == "tap" then
		return math.clamp((secs - 0.17) / 0.16, 0, 1)
	end
	local len = 0
	for i = 2, #points do
		len += far(points[i], points[i - 1])
	end
	local usual = (if stroke == "circle" then 900 else 1100) * (scale or 1) -- px a second
	local pace = math.log(math.max(1, len / math.max(secs, 0.02)) / usual, 2)
	if pace < -0.6 then
		return math.clamp((-0.6 - pace) / 0.9, 0, 1)
	end
	return -math.clamp((pace - 0.5) / 0.7, 0, 1)
end

-- How somebody moves against whoever they face. `ahead`: -1 straight away to 1 straight at them; `across` the rest.
function Strokes.stance(ahead: number, across: number): string
	if math.abs(ahead) > 0.45 and math.abs(ahead) > math.abs(across) * 1.15 then
		return if ahead > 0 then "toward" else "back"
	end
	return "still"
end

return Strokes
