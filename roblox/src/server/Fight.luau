--!strict
-- The fight. Everything that decides who is hit happens here, on the server; players only say which stroke they made.
-- A move is a thing in the world whoever made it, and meets every other: shots cross, walls stand in the way, wind turns fire back.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Shared = ReplicatedStorage:WaitForChild("Shared")
local Config = require(Shared.Config)
local Rules = require(Shared.Rules)
local Drive = require(Shared.Drive)
local Net = require(Shared.Net)

export type Cast = { stroke: string, stance: string, side: number, swing: number, target: Fighter?, at: number }
export type Fighter = {
	id: number,
	name: string,
	model: Model,
	root: BasePart,
	hum: Humanoid,
	player: Player?,
	bot: any,
	golem: boolean,
	pos: Vector3,
	hp: number,
	breath: number,
	winded: boolean,
	great: number,
	gain: number,
	power: number,
	used: string, -- the element of the last move
	casts: { { el: string, t: number } },
	lastMove: string,
	lastAt: number,
	again: number,
	wind: { mv: Config.Move, c: Cast, t: number }?,
	rest: number, -- the time until which they rest
	queue: Cast?,
	till: { [string]: number }, -- frozen, stun, fell, slow, wet, burn, guard, shield, held, back, seen: when each ends
	burnBy: Fighter?,
	rush: { mv: Config.Move, dmg: number, t: number, hit: { [number]: boolean }, el: string }?,
	lead: { x: number, y: number, t: number },
	paired: { pair: Config.Pair, to: Fighter, t: number }?,
	raising: any,
	down: boolean,
	kos: number,
	falls: number,
	streak: number,
	hitBy: { [number]: number },
	shown: { [string]: any },
}

local Fight = {}
Fight.list = {} :: { Fighter }
Fight.now = 0
Fight.walls = {} :: { any }
Fight.shots = {} :: { any }
Fight.zones = {} :: { any }
Fight.live = true -- between rounds nobody is hurt
-- Told to whoever keeps score.
Fight.onKo = nil :: ((Fighter, Fighter?) -> ())?
Fight.onEarn = nil :: ((Fighter, string, string?) -> ())?

local C, P, T = Config.CLASH, Config.POWER, Config.TEMPO
local waves: { any }, falls: { any }, greats: { any }, later: { any } = {}, {}, {}, {}
local out: { any } = {}
local nextId = 0
local BODY = 2.2 -- how wide a body is to a shot
local rng = Random.new()

local solid = Instance.new("Folder")
solid.Name = "Raised"
solid.Parent = workspace

local function id(): number
	nextId += 1
	return nextId
end
local function tell(e: any)
	table.insert(out, e)
end
Fight.tell = tell
local function flat(v: Vector3): Vector3
	local f = Vector3.new(v.X, 0, v.Z)
	return if f.Magnitude > 0.01 then f.Unit else Vector3.new(0, 0, -1)
end
local function on(f: Fighter, what: string): boolean
	return (f.till[what] or 0) > Fight.now
end
Fight.on = on
local function after(secs: number, fn: () -> ())
	table.insert(later, { t = Fight.now + secs, fn = fn })
end
Fight.after = after
local function earn(f: Fighter?, what: string, el: string?)
	if f and Fight.onEarn then
		Fight.onEarn(f, what, el)
	end
end
function Fight.inRing(f: Fighter): boolean
	return Vector3.new(f.pos.X, 0, f.pos.Z).Magnitude < Config.RING.r + 3
end
-- Can a hurt b now?
local function enemy(a: Fighter, b: Fighter): boolean
	if a == b or b.down or on(b, "shield") then
		return false
	end
	return b.golem or (Fight.live and Fight.inRing(a) and Fight.inRing(b))
end
Fight.enemy = enemy

-- ---------------------------------------------------------------- who fights
function Fight.add(model: Model, name: string, player: Player?): Fighter
	local root, hum = model:WaitForChild("HumanoidRootPart") :: BasePart, model:WaitForChild("Humanoid") :: Humanoid
	local f: Fighter = {
		id = id(), name = name, model = model, root = root, hum = hum, player = player, bot = nil, golem = false,
		pos = root.Position, hp = Config.HEALTH, breath = 100, winded = false, great = 0, gain = 0, power = 1,
		used = "fire", casts = {}, lastMove = "", lastAt = -9, again = 0, wind = nil, rest = 0, queue = nil, till = {}, burnBy = nil, rush = nil,
		lead = { x = 0, y = 0, t = -9 }, paired = nil, raising = nil, down = false, kos = 0, falls = 0, streak = 0, hitBy = {}, shown = {},
	}
	hum.MaxHealth = Config.HEALTH
	hum.Health = Config.HEALTH
	hum.UseJumpPower = false
	hum.JumpHeight = Config.JUMP
	hum.WalkSpeed = Config.WALK
	hum.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
	hum.HealthDisplayType = Enum.HumanoidHealthDisplayType.AlwaysOff
	model:SetAttribute("Title", name)
	model:SetAttribute("Fighter", f.id)
	table.insert(Fight.list, f)
	return f
end
function Fight.remove(f: Fighter)
	local i = table.find(Fight.list, f)
	if i then
		table.remove(Fight.list, i)
	end
	f.down = true
	for _, g in Fight.list do
		if g.paired and g.paired.to == f then
			g.paired = nil
		end
	end
end
function Fight.find(n: any): Fighter?
	for _, f in Fight.list do
		if f.id == n then
			return f
		end
	end
	return nil
end
function Fight.of(player: Player): Fighter?
	for _, f in Fight.list do
		if f.player == player then
			return f
		end
	end
	return nil
end

-- A body is moved by whoever owns it.
local function shove(f: Fighter, v: Vector3, secs: number, rush: boolean?)
	if f.golem then
		return
	end
	if f.player then
		tell({ e = "push", to = f.id, v = v, secs = secs, rush = rush })
	else
		Drive.push(f.root, v, secs, rush)
	end
end

local function answered(f: Fighter)
	if (f.till.answer or 0) > Fight.now then
		return
	end
	f.till.answer = Fight.now + 0.5
	f.breath = math.min(100, f.breath + T.answer)
	f.great = math.min(Config.GREAT.need, f.great + 3)
	earn(f, "answer")
end

local function fall(f: Fighter, by: Fighter?)
	f.down = true
	f.hp = 0
	f.falls += 1
	f.wind, f.queue, f.rush, f.paired = nil, nil, nil, nil
	f.streak = 0
	if f.raising then
		f.raising.gone = true
		f.raising = nil
	end
	if by and by ~= f then
		by.kos += 1
		by.streak += 1
		by.hp = math.min(Config.HEALTH, by.hp + 25)
		earn(by, "ko")
	end
	tell({ e = "ko", id = f.id, by = by and by.id or 0, p = f.pos })
	if Fight.onKo then
		Fight.onKo(f, by)
	end
end

export type Blow = { dir: Vector3?, push: number?, up: number?, burn: number?, soak: number?, slow: number?, fells: number?, stun: number?, name: string?, above: boolean?, plain: boolean? }

-- Blows, bursts and pairs lead to one another, so they are found here by name.
local Act = {} :: { hit: (Fighter, Fighter, number, string, Blow) -> boolean }

-- Everybody near p is struck. `skip`: who has had theirs.
local function burst(by: Fighter, p: Vector3, r: number, dmg: number, el: string, b: Blow, skip: Fighter?): number
	local n = 0
	for _, f in table.clone(Fight.list) do
		if f ~= skip and enemy(by, f) and (Vector3.new(f.pos.X - p.X, 0, f.pos.Z - p.Z)).Magnitude < r + 1.5 and f.pos.Y - p.Y < r + 6 then
			local c = table.clone(b)
			c.dir = flat(f.pos - p)
			if Act.hit(by, f, dmg, el, c) then
				n += 1
			end
		end
	end
	return n
end
local function zone(by: Fighter, kind: string, p: Vector3, r: number, secs: number, dps: number)
	local z = { id = id(), by = by, kind = kind, p = Vector3.new(p.X, 0, p.Z), r = r, t = Fight.now + secs, dps = dps, tick = 0 }
	table.insert(Fight.zones, z)
	tell({ e = "zone", id = z.id, kind = kind, p = z.p, r = r, secs = secs })
	return z
end

-- ---------------------------------------------------------------- two elements, one after the other
local function react(by: Fighter, to: Fighter, pair: Config.Pair, el: string)
	to.till.held = Fight.now + Config.PAIR_REST
	by.casts = {}
	by.paired = { pair = pair, to = to, t = Fight.now }
	by.great = math.min(Config.GREAT.need, by.great + 4)
	earn(by, "pair")
	tell({ e = "pair", by = by.id, to = to.id, name = pair.name, finish = pair.finish, p = to.pos })
	Act.hit(by, to, pair.dmg, el, { plain = true, up = pair.up, push = pair.push, stun = pair.stun, slow = pair.slow, name = pair.name })
	if pair.freeze and not to.down and not to.golem then
		to.till.frozen = Fight.now + pair.freeze * (if on(to, "wet") then 1.2 else 1)
		to.wind = nil
	end
	if pair.zone then
		zone(by, "lava", to.pos, pair.r or 7, pair.zone, pair.dps or 8)
	elseif pair.r then
		burst(by, to.pos, pair.r, pair.dmg, el, { plain = true, up = pair.up, push = pair.push, stun = pair.stun }, to)
	end
end
-- How long there is to finish it: longer on the old stone, where it is being learned.
local function window(to: Fighter): number
	return Config.FINISH_SECS * (if to.golem then 3 else 1)
end
local function finish(by: Fighter, to: Fighter, pair: Config.Pair, el: string)
	by.paired = nil
	tell({ e = "finish", by = by.id, to = to.id, name = pair.finish, pair = pair.name, p = to.pos })
	to.till.frozen = 0
	burst(by, to.pos, 9, pair.finishDmg, el, { plain = true, up = pair.finishUp, push = 40, fells = if pair.finishUp then nil else 0.8, name = pair.finish })
end

-- One blow. → true if it landed.
function Act.hit(by: Fighter, to: Fighter, dmg: number, el: string, b: Blow): boolean
	if not enemy(by, to) then
		return false
	end
	if on(to, "guard") and not b.above and not b.plain then
		dmg *= 0.35
		b = { name = b.name } :: Blow
		answered(to)
		tell({ e = "guarded", to = to.id, el = el })
	end
	if on(to, "frozen") and dmg >= 9 then
		to.till.frozen = 0
		dmg *= 1.35
		tell({ e = "shatter", id = to.id, p = to.pos })
	end
	if el == "fire" and on(to, "wet") then
		dmg *= 0.75
		to.till.wet = Fight.now + 1
	elseif el == "water" and on(to, "burn") then
		to.till.burn = 0
	end
	local bar = dmg * Config.TOLL * (if by.bot then by.bot.skill.dmg else 1)
	if not to.golem then
		to.hp -= bar
		by.gain += dmg
		to.gain += dmg * P.taken
		by.great = math.min(Config.GREAT.need, by.great + bar * Config.GREAT.dealt)
		to.great = math.min(Config.GREAT.need, to.great + bar * Config.GREAT.taken)
	else
		by.great = math.min(Config.GREAT.need, by.great + bar * 0.4)
	end
	to.till.fought, by.till.fought = Fight.now + 4, Fight.now + 4
	to.hitBy[by.id] = Fight.now
	if to.wind and dmg >= T.breaks and to.wind.t > 0.05 and not to.golem then
		to.wind = nil
		answered(by)
		tell({ e = "broke", id = to.id })
	end
	if to.raising then
		to.raising.taken += dmg
	end
	if (b.burn or 0) > 0 and not on(to, "wet") then
		to.till.burn = math.max(to.till.burn or 0, Fight.now + (b.burn or 0))
		to.burnBy = by
	end
	if b.soak then
		to.till.wet = Fight.now + b.soak
	end
	if b.slow then
		to.till.slow = Fight.now + b.slow
	end
	local holds = not to.golem and Fight.now > (to.till.dizzy or 0)
	if holds and (b.fells or b.stun) then
		to.till.dizzy = Fight.now + Config.PAIR_REST
		if b.fells then
			to.till.fell = Fight.now + b.fells
		else
			to.till.stun = Fight.now + (b.stun or 0)
		end
		to.wind = nil
	end
	local dir = b.dir or flat(to.pos - by.pos)
	if (b.push or 0) > 0 or (b.up or 0) > 0 then
		shove(to, dir * (b.push or 6) + Vector3.new(0, b.up or 0, 0), 0.34)
	end
	tell({ e = "hit", to = to.id, by = by.id, el = el, n = math.max(1, math.round(bar)), p = to.pos, d = dir, k = dmg, name = b.name })
	earn(by, "hit", el)
	if to.hp <= 0 then
		fall(to, by)
		return true
	end
	if not b.plain then
		local last = by.paired
		if b.above and last and last.to == to and Fight.now - last.t < window(to) then
			finish(by, to, last.pair, el)
		elseif Fight.now > (to.till.held or 0) then
			for i = #by.casts, 1, -1 do
				local was = by.casts[i]
				local pair = Rules.pair(was.el, el)
				if pair and Fight.now - was.t < Config.MARK then
					react(by, to, pair, el)
					break
				end
			end
		end
	end
	return true
end

-- ---------------------------------------------------------------- what is in flight
local function aimOf(by: Fighter, target: Fighter?, from: Vector3, dir: Vector3): Vector3
	local p = if target and not target.down then target.pos else from + dir * 60
	local l = by.lead
	if Fight.now - l.t < 0.25 then
		local ahead = flat(p - by.pos)
		local right = Vector3.new(-ahead.Z, 0, ahead.X)
		p += right * l.x * 16 + ahead * l.y * 16
	end
	return p
end
local function leading(f: Fighter): boolean
	return Fight.now - f.lead.t < 0.25 and math.abs(f.lead.x) + math.abs(f.lead.y) > 0.15
end
local function shoot(by: Fighter, mv: Config.Move, c: Cast, from: Vector3, dir: Vector3, dmg: number, size: number, look: string?)
	local s = {
		id = id(), by = by, mv = mv, el = mv.el, p = from, was = from, v = dir * (mv.speed or 60), r = (mv.r or 1.5) * size, dmg = dmg,
		t = 0, life = mv.secs or 2.6, target = c.target, whirl = mv.kind == "whirl", dir = flat(dir), veiled = false,
		g = if (mv.arc or 0) > 0 then 60 else nil,
	}
	table.insert(Fight.shots, s)
	tell({ e = "shot", id = s.id, by = by.id, mv = mv.id, el = mv.el, p = from, r = s.r, look = look })
	return s
end
local function spend(s: any, k: number)
	if k <= 0 then
		s.dead = true
	else
		s.dmg *= k
		s.r *= math.max(0.7, math.sqrt(k))
	end
end
-- Something short and near meets the shots in front of it: a whip cuts a fireball out of the air.
local function swat(by: Fighter, el: string, force: number, touches: (Vector3) -> boolean)
	for _, s in Fight.shots do
		if not s.dead and s.by ~= by and touches(s.p) then
			local mine, theirs = Rules.meet(el, force, s.el, s.dmg)
			if mine >= 0 and theirs < 1 then
				spend(s, theirs)
				tell({ e = "meet", a = el, b = s.el, p = s.p })
				if s.dead then
					answered(by)
				end
			end
		end
	end
end
-- The first wall of somebody else's that the way from a to b goes through.
local function wallOn(by: Fighter, a: Vector3, b: Vector3, r: number): any
	for _, w in Fight.walls do
		if w.by ~= by and not w.gone then
			local la, lb = w.cf:PointToObjectSpace(a), w.cf:PointToObjectSpace(b)
			local thick = 1.4 + r
			if (la.Z * lb.Z <= 0 or math.abs(lb.Z) < thick) then
				local k = if la.Z ~= lb.Z then math.clamp(la.Z / (la.Z - lb.Z), 0, 1) else 1
				local at = la:Lerp(lb, k)
				if math.abs(at.X) < w.wide / 2 + r * 0.5 and at.Y < w.high / 2 + r * 0.5 then
					return w
				end
			end
		end
	end
	return nil
end
local function fell(w: any)
	if w.gone then
		return
	end
	w.gone = true
	for _, part in w.parts do
		part:Destroy()
	end
	tell({ e = "unwall", id = w.id })
end
local function wear(w: any, force: number, el: string, p: Vector3)
	w.hp -= force * C.mass[el]
	tell({ e = "crack", id = w.id, p = p, el = el, k = math.clamp(w.hp / C.wall, 0, 1) })
	answered(w.by)
	if w.hp <= 0 then
		fell(w)
	end
end
local function raise(by: Fighter, mv: Config.Move, dir: Vector3, size: number)
	local mine = 0
	for _, w in Fight.walls do
		if w.by == by and not w.gone then
			mine += 1
			if mine >= 2 then
				fell(w)
			end
		end
	end
	local at = Vector3.new(by.pos.X, 0, by.pos.Z) + dir * 7
	local wide, high = (mv.wide or 14) * size, 9
	local cf = CFrame.lookAt(at + Vector3.new(0, high / 2, 0), at + Vector3.new(0, high / 2, 0) + dir)
	local w = { id = id(), by = by, cf = cf, wide = wide, high = high, hp = C.wall * size, t = Fight.now, till = Fight.now + (mv.secs or 12), parts = {}, gone = false }
	for i = -1, 1 do -- three slabs, the outer two turned in a little
		local part = Instance.new("Part")
		part.Name = "Slab"
		part.Anchored = true
		part.CanTouch = false
		part.Transparency = 1
		part.Size = Vector3.new(wide / 3 + 0.4, high, 2.4)
		part.CFrame = cf * CFrame.new(i * wide / 3, 0, math.abs(i) * 0.8) * CFrame.Angles(0, -i * 0.28, 0)
		part.Parent = solid
		table.insert(w.parts, part)
	end
	table.insert(Fight.walls, w)
	tell({ e = "wall", id = w.id, by = by.id, cf = cf, wide = wide, high = high })
	return w
end

-- ---------------------------------------------------------------- making a move
local function release(f: Fighter, mv: Config.Move, c: Cast)
	local target = c.target
	if target and target.down then
		target = nil
		c.target = nil
	end
	local dir = flat(if target then target.pos - f.pos else f.root.CFrame.LookVector)
	local right = Vector3.new(-dir.Z, 0, dir.X)
	local size = Rules.size(f.power)
	local dmg = Rules.harm(mv, c.swing, f.power)
	local hand = f.pos + Vector3.new(0, 1.2, 0) + dir * 2.2

	-- Your own wall in front of you, and then another move.
	local wall = nil
	if c.stance ~= "back" then
		for _, w in Fight.walls do
			local to = Vector3.new(w.cf.X - f.pos.X, 0, w.cf.Z - f.pos.Z)
			if w.by == f and not w.gone and Fight.now - w.t > 0.25 and to.Magnitude < Config.THROUGH_REACH and to.Unit:Dot(dir) > 0.3 then
				wall = w
			end
		end
	end
	if wall and mv.kind ~= "rush" and mv.kind ~= "fall" then
		mv = Config.THROUGH[mv.el]
		dmg = Rules.harm(mv, c.swing, f.power)
		fell(wall)
		local n = mv.n or 1
		for i = 1, n do
			local off = if n > 1 then right * ((i - 0.5) / n - 0.5) * wall.wide + Vector3.new(0, rng:NextNumber(-2, 2), 0) else Vector3.zero
			local from = wall.cf.Position + off
			shoot(f, mv, c, from, ((if target then target.pos else from + dir * 40) - from).Unit, dmg, size, "slab")
		end
		tell({ e = "go", id = f.id, mv = mv.id, d = dir, side = c.side, name = mv.name })
		table.insert(f.casts, { el = mv.el, t = Fight.now })
		return
	end

	tell({ e = "go", id = f.id, mv = mv.id, d = dir, side = c.side, name = mv.name, to = if target then target.id else 0, k = size })
	table.insert(f.casts, { el = mv.el, t = Fight.now })
	if #f.casts > 4 then
		table.remove(f.casts, 1)
	end

	if mv.kind == "shot" then
		-- Leaned aside, it bows out that way and hooks in.
		local d = (dir + right * c.side * 0.45 + Vector3.new(0, (mv.arc or 0) / (mv.speed or 60), 0)).Unit
		shoot(f, mv, c, hand + (if mv.el == "earth" then Vector3.new(0, 3, 0) else Vector3.zero), d, dmg, size)
	elseif mv.kind == "whirl" then
		local d = (dir + right * c.side * 0.5).Unit
		shoot(f, mv, c, Vector3.new(f.pos.X, 3, f.pos.Z) + dir * 5, d, dmg, size)
	elseif mv.kind == "wave" then
		local w = { id = id(), by = f, mv = mv, el = mv.el, p = Vector3.new(f.pos.X, 0, f.pos.Z) + dir * 3, dir = dir, gone = 0, dmg = dmg, wide = (mv.wide or 4) * size, target = target, hit = {}, up = mv.up }
		table.insert(waves, w)
		tell({ e = "wave", id = w.id, by = f.id, mv = mv.id, el = mv.el, p = w.p, d = dir, r = w.wide })
	elseif mv.kind == "sweep" then
		local reach, cos = (mv.reach or 24) * size, math.cos(math.rad(mv.angle or 60))
		local function touches(p: Vector3): boolean
			local to = Vector3.new(p.X - f.pos.X, 0, p.Z - f.pos.Z)
			return to.Magnitude < reach + 1.5 and (to.Magnitude < 4 or to.Unit:Dot(dir) > cos)
		end
		swat(f, mv.el, dmg, touches)
		after(0.12, function()
			if f.down then
				return
			end
			for _, g in table.clone(Fight.list) do
				if enemy(f, g) and touches(g.pos) then
					local w = wallOn(f, f.pos, g.pos, 0.2)
					if w then
						wear(w, dmg, mv.el, g.pos)
					else
						Act.hit(f, g, dmg, mv.el, { dir = (right * -c.side + dir * 0.4).Unit, push = mv.push, soak = mv.soak, name = mv.name })
					end
				end
			end
		end)
	elseif mv.kind == "cone" then
		local reach, cos = (mv.reach or 18) * size, math.cos(math.rad(mv.angle or 45))
		local from = f.pos
		local function touches(p: Vector3): boolean
			local to = Vector3.new(p.X - from.X, 0, p.Z - from.Z)
			return to.Magnitude < reach + 1 and (to.Magnitude < 3 or to.Unit:Dot(dir) > cos)
		end
		swat(f, mv.el, dmg * 1.2, touches)
		for _, g in table.clone(Fight.list) do
			if enemy(f, g) and touches(g.pos) then
				local w = wallOn(f, from, g.pos, 0.2)
				if w then
					wear(w, dmg, mv.el, g.pos)
				else
					Act.hit(f, g, dmg, mv.el, { dir = dir, push = mv.push, burn = mv.burn, name = mv.name })
				end
			end
		end
		shove(f, -dir * (mv.hop or 0) + Vector3.new(0, 26, 0), 0.3)
	elseif mv.kind == "rush" then
		local far = if target then (Vector3.new(target.pos.X - f.pos.X, 0, target.pos.Z - f.pos.Z)).Magnitude else 26
		local secs = mv.secs or 0.35
		local d = dir
		if mv.past then
			-- Round the shoulder you circled to, and out behind them.
			d = flat(dir * (far + 9) + right * c.side * 4)
			secs = math.clamp((far + 9) / (mv.speed or 80), 0.2, 0.62)
		else
			d = flat(dir * math.max(far, 8) + right * c.side * 3)
			secs = math.clamp((far + 3) / (mv.speed or 80), 0.18, secs * 1.35)
		end
		f.rush = { mv = mv, dmg = dmg, t = Fight.now + secs + 0.12, hit = {}, el = mv.el }
		shove(f, d * (mv.speed or 80), secs, true)
	elseif mv.kind == "wall" then
		raise(f, mv, dir, size)
	elseif mv.kind == "mist" then
		zone(f, "mist", f.pos, (mv.r or 12) * size, mv.secs or 5, 0)
	elseif mv.kind == "guard" then
		f.till.guard = Fight.now + (mv.secs or 1)
		burst(f, f.pos, mv.r or 8, dmg, mv.el, { push = mv.push, name = mv.name })
	elseif mv.kind == "fall" then
		for i = 1, mv.n or 1 do
			local spot = if target then target.pos else f.pos + dir * 30
			local off = if i > 1 then Vector3.new(rng:NextNumber(-6, 6), 0, rng:NextNumber(-6, 6)) else Vector3.zero
			local x = { id = id(), by = f, mv = mv, el = mv.el, p = Vector3.new(spot.X, 0, spot.Z) + off, off = off, r = (mv.r or 8) * size, dmg = dmg, t = 0.95 + (i - 1) * 0.2, target = target }
			table.insert(falls, x)
			tell({ e = "fall", id = x.id, by = f.id, mv = mv.id, el = mv.el, p = x.p, r = x.r, secs = x.t })
		end
	end
end

local function begin(f: Fighter, c: Cast)
	local mv = Rules.move(c.stroke, c.stance, f.used)
	local again = if f.lastMove == mv.id and Fight.now - f.lastAt < T.againSecs then f.again + 1 else 0
	local other = mv.el ~= f.used and Fight.now - f.lastAt < T.againSecs
	local wind, rest, breath = Rules.tempo(mv, c.swing, again, other, f.winded)
	f.again, f.lastMove, f.lastAt, f.used = again, mv.id, Fight.now, mv.el
	f.breath = math.max(0, f.breath - breath)
	if f.breath <= 0 then
		f.winded = true
	end
	f.wind = { mv = mv, c = c, t = wind }
	f.rest = Fight.now + wind + rest
	f.till.shield = 0
	tell({ e = "wind", id = f.id, mv = mv.id, el = mv.el, secs = wind, side = c.side, swing = c.swing })
end

-- Somebody made a stroke. Nothing is refused: it is made now, kept for a moment, or cracks the ice they stand in.
function Fight.cast(f: Fighter, stroke: string, stance: string, side: number, swing: number, target: Fighter?)
	if f.down or f.raising then
		return
	end
	if on(f, "frozen") then
		local el = Rules.elementOf(stroke, f.used)
		f.till.frozen -= if el == "fire" then 0.9 else 0.22
		tell({ e = "struggle", id = f.id })
		return
	end
	if target == f or (target and target.down) then
		target = nil
	end
	local c: Cast = { stroke = stroke, stance = stance, side = side, swing = swing, target = target, at = Fight.now }
	if f.wind or Fight.now < f.rest or on(f, "stun") or on(f, "fell") then
		f.queue = c
		return
	end
	begin(f, c)
end
function Fight.lead(f: Fighter, x: number, y: number)
	f.lead.x, f.lead.y, f.lead.t = math.clamp(x, -1, 1), math.clamp(y, -1, 1), Fight.now
end

-- ---------------------------------------------------------------- great moves: raised, led, let go
function Fight.great(f: Fighter, target: Fighter?)
	if f.down or f.raising or f.great < Config.GREAT.need or on(f, "frozen") or on(f, "fell") or on(f, "stun") then
		return
	end
	local G = (Config.GREAT :: any)[f.used] :: Config.Great
	local dir = flat(if target then target.pos - f.pos else f.root.CFrame.LookVector)
	f.great = 0
	f.wind, f.queue, f.rush = nil, nil, nil
	f.till.shield = 0
	local g = { id = id(), by = f, el = f.used, G = G, p = Vector3.new(f.pos.X, 0, f.pos.Z) + dir * 16, t = 0, taken = 0, target = target, touched = {}, drop = false, gone = false, size = Rules.size(f.power) }
	f.raising = g
	table.insert(greats, g)
	tell({ e = "great", id = g.id, by = f.id, el = g.el, p = g.p, name = G.name })
	earn(f, "great", g.el)
end
function Fight.drop(f: Fighter)
	if f.raising then
		f.raising.drop = true
	end
end
local function stepGreats(dt: number)
	for i = #greats, 1, -1 do
		local g = greats[i]
		local by, G = g.by, g.G
		g.t += dt
		if g.gone or by.down or g.taken >= Config.GREAT.breaks then
			table.remove(greats, i)
			by.raising = nil
			by.rest = Fight.now + 0.4
			tell({ e = "ungreat", id = g.id, broken = true })
			continue
		end
		if g.target and g.target.down then
			g.target = nil
		end
		if not g.target then
			local best = 90
			for _, f in Fight.list do
				local d = (f.pos - g.p).Magnitude
				if enemy(by, f) and d < best then
					best, g.target = d, f
				end
			end
		end
		local base = if g.target then g.target.pos else g.p
		local ahead = flat(base - by.pos)
		local right = Vector3.new(-ahead.Z, 0, ahead.X)
		local led = Fight.now - by.lead.t < 0.4
		local goal = base + (if led then right * by.lead.x * Config.GREAT.reach + ahead * by.lead.y * Config.GREAT.reach else Vector3.zero)
		local to = Vector3.new(goal.X - g.p.X, 0, goal.Z - g.p.Z)
		local speed = G.speed * (if led then 1 else 0.55)
		g.p += if to.Magnitude > 0.1 then to.Unit * math.min(to.Magnitude, speed * dt) else Vector3.zero
		if g.t > Config.GREAT.rise then
			for _, f in table.clone(Fight.list) do
				if enemy(by, f) and (Vector3.new(f.pos.X - g.p.X, 0, f.pos.Z - g.p.Z)).Magnitude < G.touchR and Fight.now > (g.touched[f.id] or 0) then
					g.touched[f.id] = Fight.now + 0.45
					Act.hit(by, f, G.touch, g.el, { plain = true, push = 16, up = if g.el == "air" then 34 elseif g.el == "earth" then 24 else 0, burn = if g.el == "fire" then 1 else nil, soak = if g.el == "water" then 4 else nil, name = G.name })
				end
			end
			if g.drop or g.t > Config.GREAT.most then
				table.remove(greats, i)
				by.raising = nil
				by.rest = Fight.now + 0.7
				tell({ e = "ungreat", id = g.id, p = g.p })
				after(0.42, function()
					tell({ e = "strike", id = g.id, el = g.el, p = g.p, r = G.r * g.size })
					burst(by, g.p, G.r * g.size, G.dmg * P.worth[by.power], g.el, { plain = true, above = true, up = G.up, push = G.push, burn = if g.el == "fire" then 3 else nil, soak = if g.el == "water" then 6 else nil, name = G.name })
					for _, w in Fight.walls do
						if not w.gone and w.by ~= by and (w.cf.Position - g.p).Magnitude < G.r then
							fell(w)
						end
					end
					if g.el == "fire" then
						zone(by, "lava", g.p, G.staysR, G.stays, 10)
					elseif g.el == "water" then
						zone(by, "flood", g.p, G.staysR, G.stays, 0)
					elseif g.el == "air" then
						zone(by, "lift", g.p, G.staysR, G.stays, 0)
					else
						local fist = Instance.new("Part")
						fist.Name = "Fist"
						fist.Anchored = true
						fist.Transparency = 1
						fist.CanTouch = false
						fist.Size = Vector3.new(9, 10, 9)
						fist.Position = g.p + Vector3.new(0, 5, 0)
						fist.Parent = solid
						for _, f in Fight.list do -- nobody is left inside it
							local d = Vector3.new(f.pos.X - g.p.X, 0, f.pos.Z - g.p.Z)
							if d.Magnitude < 7 then
								shove(f, flat(d) * 60 + Vector3.new(0, 30, 0), 0.3)
							end
						end
						after(G.stays, function()
							fist:Destroy()
							tell({ e = "ungreat", id = g.id, gone = true })
						end)
					end
				end)
			end
		end
	end
end

-- ---------------------------------------------------------------- every step
local function stepShots(dt: number)
	local shots = Fight.shots
	for _, s in shots do
		s.t += dt
		s.was = s.p
		if s.target and s.target.down then
			s.target = nil
		end
		local aim = aimOf(s.by, s.target, s.p, s.dir)
		local led = leading(s.by)
		local to = aim - s.p
		if s.whirl then
			to = Vector3.new(to.X, 0, to.Z)
		end
		local near = to.Magnitude
		-- It comes round to them, and close by it no longer can: a step aside is enough.
		local rate = math.min(1, (if led then 7 elseif near > 16 then 3.4 else 0.9) * dt)
		if s.g then
			-- Thrown in an arc: turns level, and falls so as to come down where they are.
			local v, level = Vector3.new(s.v.X, 0, s.v.Z), Vector3.new(to.X, 0, to.Z)
			local up = s.v.Y - s.g * dt
			if (s.target or led) and level.Magnitude > 2 and level:Dot(v) > 0 then
				v = v.Unit:Lerp(level.Unit, rate).Unit * v.Magnitude
				local secs = level.Magnitude / v.Magnitude
				up = to.Y / secs + s.g * secs / 2
			end
			s.v = v + Vector3.new(0, math.clamp(up, -90, 45), 0)
		elseif (s.target or led) and near > 1 then
			s.v = s.v.Unit:Lerp(to.Unit, rate).Unit * s.v.Magnitude
		end
		s.p += s.v * dt
		if s.p.Y < s.r * 0.8 then
			s.p = Vector3.new(s.p.X, s.r * 0.8, s.p.Z)
			s.v = Vector3.new(s.v.X, math.max(0, s.v.Y), s.v.Z)
		end
		local w = wallOn(s.by, s.was, s.p, s.r)
		if w then
			wear(w, s.dmg, s.el, s.p)
			s.dead = true
			continue
		end
		if s.t > s.life or Vector3.new(s.p.X, 0, s.p.Z).Magnitude > Config.RING.r + 70 then
			s.dead = true
			continue
		end
		for _, z in Fight.zones do
			if z.kind == "mist" and z.by ~= s.by and not s.veiled and (s.p - z.p).Magnitude < z.r then
				s.veiled = true
				tell({ e = "meet", a = "water", b = s.el, p = s.p })
				spend(s, if s.el == "fire" then 0 else 0.4)
				answered(z.by)
			end
		end
		if s.dead then
			continue
		end
		for _, f in table.clone(Fight.list) do
			if not enemy(s.by, f) or Rules.toLine(f.pos, s.was, s.p) > s.r + BODY then
				continue
			end
			if on(f, "guard") and not s.whirl then
				if s.r > 2.2 then -- too heavy to throw back
					spend(s, 0.4)
					s.v = (s.v.Unit + Vector3.new(-s.v.Unit.Z, 0, s.v.Unit.X) * 1.2).Unit * s.v.Magnitude
					s.target = nil
				else
					local was = s.by
					s.by, s.target = f, was
					s.v = -s.v * 1.15
					s.dir = -s.dir
					s.t = 0
					s.dmg *= 1.15
				end
				answered(f)
				tell({ e = "turned", id = s.id, by = f.id, p = s.p })
				break
			end
			local mv = s.mv
			Act.hit(s.by, f, s.dmg, s.el, { dir = flat(s.v), push = mv.push, up = mv.up, burn = mv.burn, soak = mv.soak, slow = mv.slow, fells = mv.fells, stun = mv.stun, name = mv.name })
			s.dead = true
			break
		end
	end
	for i = 1, #shots do
		for j = i + 1, #shots do
			local a, b = shots[i], shots[j]
			if not a.dead and not b.dead and a.by ~= b.by and Rules.gap(a.p, a.p - a.was, b.p, b.p - b.was) < a.r + b.r + 1.3 then
				local ka, kb = Rules.meet(a.el, a.dmg, b.el, b.dmg)
				tell({ e = "meet", a = a.el, b = b.el, p = (a.p + b.p) / 2 })
				spend(a, ka)
				spend(b, kb)
				if a.dead then
					answered(b.by)
				end
				if b.dead then
					answered(a.by)
				end
			end
		end
	end
	for i = #shots, 1, -1 do
		if shots[i].dead then
			tell({ e = "unshot", id = shots[i].id, p = shots[i].p })
			table.remove(shots, i)
		end
	end
end
local function stepWaves(dt: number)
	for i = #waves, 1, -1 do
		local w = waves[i]
		local mv = w.mv
		if w.target and not w.target.down then
			local to = flat(aimOf(w.by, w.target, w.p, w.dir) - w.p)
			w.dir = flat(w.dir:Lerp(to, math.min(1, (if leading(w.by) then 5 else 1.1) * dt)))
		end
		local was = w.p
		w.p += w.dir * (mv.speed or 60) * dt
		w.gone += (mv.speed or 60) * dt
		local wall = wallOn(w.by, was + Vector3.new(0, 1, 0), w.p + Vector3.new(0, 1, 0), 0.5)
		if wall then
			wear(wall, w.dmg, w.el, w.p)
		end
		for _, f in table.clone(Fight.list) do
			-- It runs along the ground: somebody in the air is over it.
			if not w.hit[f.id] and enemy(w.by, f) and f.pos.Y < 5.4 and Rules.toLine(Vector3.new(f.pos.X, 0, f.pos.Z), was, w.p) < w.wide + 1.4 then
				w.hit[f.id] = true
				Act.hit(w.by, f, w.dmg, w.el, { dir = w.dir, push = mv.push or 10, up = mv.up, soak = mv.soak, name = mv.name })
			end
		end
		if wall or w.gone > (mv.len or 60) then
			tell({ e = "unwave", id = w.id, p = w.p })
			table.remove(waves, i)
		end
	end
end
local function stepFalls(dt: number)
	for i = #falls, 1, -1 do
		local x = falls[i]
		x.t -= dt
		if x.t > 0.3 and x.target and not x.target.down then -- it comes with them, until it is nearly down
			local goal = aimOf(x.by, x.target, x.p, Vector3.zAxis) + x.off
			local to = Vector3.new(goal.X - x.p.X, 0, goal.Z - x.p.Z)
			if to.Magnitude > 0.1 then
				x.p += to.Unit * math.min(to.Magnitude, 26 * dt)
			end
		end
		if x.t <= 0 then
			table.remove(falls, i)
			local mv = x.mv
			local stopped = false
			for _, w in Fight.walls do -- a wall bends over whoever stands close behind it
				if not w.gone and w.by ~= x.by and not w.by.down and (w.by.pos - x.p).Magnitude < x.r + 3 and (w.by.pos - w.cf.Position).Magnitude < 10 then
					wear(w, x.dmg * 1.5, x.el, x.p + Vector3.new(0, 8, 0))
					stopped = true
					break
				end
			end
			tell({ e = "land", id = x.id, el = x.el, mv = mv.id, p = x.p, r = x.r, stopped = stopped })
			if not stopped then
				burst(x.by, x.p, x.r, x.dmg, x.el, { above = true, push = mv.push, burn = mv.burn, soak = mv.soak, slow = mv.slow, fells = mv.fells, name = mv.name })
			end
		end
	end
end
local function stepZones()
	for i = #Fight.zones, 1, -1 do
		local z = Fight.zones[i]
		if Fight.now > z.t then
			tell({ e = "unzone", id = z.id })
			table.remove(Fight.zones, i)
			continue
		end
		if Fight.now < z.tick then
			continue
		end
		z.tick = Fight.now + 0.4
		for _, f in table.clone(Fight.list) do
			if z.kind == "mist" or f.down or f.pos.Y > 7 or (Vector3.new(f.pos.X - z.p.X, 0, f.pos.Z - z.p.Z)).Magnitude > z.r + 1 then
				continue
			end
			if z.kind == "lift" then
				shove(f, flat(f.pos - z.p) * 10 + Vector3.new(0, 74, 0), 0.3)
			elseif enemy(z.by, f) then
				if z.kind == "lava" then
					Act.hit(z.by, f, z.dps * 0.4, "fire", { plain = true, burn = 0.8, name = "Lava" })
				elseif z.kind == "flood" then
					f.till.wet, f.till.slow = Fight.now + 3, Fight.now + 0.6
				end
			end
		end
	end
end

local BUSY = { "frozen", "fell", "stun" }
-- Only what changed is sent.
local function show(f: Fighter, k: string, v: any)
	if f.shown[k] ~= v then
		f.shown[k] = v
		f.model:SetAttribute(k, v)
	end
end
local function stepFighter(f: Fighter, dt: number)
	f.pos = f.root.Position
	if f.down then
		show(f, "Down", true)
		show(f, "Hp", 0)
		f.hum.WalkSpeed = 0
		return
	end
	f.breath = math.min(100, f.breath + T.back * dt * (if f.wind then 0 else 1))
	if f.winded and f.breath >= T.windedUntil then
		f.winded = false
	end
	local ring = Fight.inRing(f)
	if ring and Fight.live and not f.golem and on(f, "fought") then
		f.great = math.min(Config.GREAT.need, f.great + Config.GREAT.clock * dt)
	end
	if on(f, "burn") and Fight.now > (f.till.burnTick or 0) then
		f.till.burnTick = Fight.now + 0.5
		local by = f.burnBy
		if by and enemy(by, f) then
			f.hp -= Config.BURN.dps * 0.5 * Config.TOLL * (if by.bot then by.bot.skill.dmg else 1)
			if f.golem then
				f.hp = Config.HEALTH
			elseif f.hp <= 0 then
				fall(f, by)
				return
			end
		end
	end
	if f.hp < Config.HEALTH and not on(f, "fought") then -- out of it for a while, you mend
		f.hp = math.min(Config.HEALTH, f.hp + 9 * dt)
	end
	f.power = Rules.power(f.gain)
	if f.paired and Fight.now - f.paired.t > window(f.paired.to) then
		f.paired = nil
	end

	if f.wind then
		f.wind.t -= dt
		if f.wind.t <= 0 then
			local w = f.wind
			f.wind = nil
			release(f, w.mv, w.c)
		end
	elseif f.queue and Fight.now >= f.rest and not on(f, "stun") and not on(f, "fell") and not on(f, "frozen") then
		local c = f.queue
		f.queue = nil
		if Fight.now - c.at < T.buffer + 0.3 then
			begin(f, c)
		end
	end
	if f.rush then
		if Fight.now > f.rush.t then
			f.rush = nil
		else
			local r = f.rush
			for _, g in table.clone(Fight.list) do
				if not r.hit[g.id] and enemy(f, g) and (g.pos - f.pos).Magnitude < (r.mv.r or 5) + 1.5 then
					r.hit[g.id] = true
					Act.hit(f, g, r.dmg, r.el, { push = r.mv.push, burn = r.mv.burn, soak = r.mv.soak, stun = r.mv.stun, name = r.mv.name })
				end
			end
		end
	end

	local held = ""
	for _, k in BUSY do
		if on(f, k) then
			held = k
			break
		end
	end
	local speed = Config.WALK * (if on(f, "slow") then 0.55 else 1) * (if f.wind and f.wind.mv.heft == "heavy" then 0.6 else 1)
	if held ~= "" or f.raising or f.golem then
		speed = 0
	end
	if f.shown.speed ~= speed then
		f.shown.speed = speed
		f.hum.WalkSpeed = speed
		f.hum.JumpHeight = if speed == 0 then 0 else Config.JUMP
	end
	show(f, "Down", false)
	show(f, "Hp", math.max(1, math.ceil(f.hp)))
	show(f, "Breath", math.floor(f.breath / 5) * 5)
	show(f, "Great", math.floor(f.great))
	show(f, "Power", f.power)
	show(f, "Used", f.used)
	show(f, "Held", held)
	show(f, "Wet", on(f, "wet"))
	show(f, "Burning", on(f, "burn"))
	show(f, "Slowed", on(f, "slow"))
	show(f, "Guard", on(f, "guard"))
	show(f, "Shield", on(f, "shield"))
	show(f, "Ring", ring)
	local last = f.casts[#f.casts]
	show(f, "Mark", if last and Fight.now - last.t < Config.MARK then last.el else "")
	show(f, "Kos", f.kos)
end

local pathAt = 0
function Fight.step(dt: number)
	Fight.now += dt
	for i = #later, 1, -1 do
		if Fight.now >= later[i].t then
			local fn = later[i].fn
			table.remove(later, i)
			fn()
		end
	end
	for _, f in table.clone(Fight.list) do
		if f.root.Parent then
			stepFighter(f, dt)
		end
	end
	for i = #Fight.walls, 1, -1 do
		local w = Fight.walls[i]
		if not w.gone and Fight.now > w.till then
			fell(w)
		end
		if w.gone then
			table.remove(Fight.walls, i)
		end
	end
	stepShots(dt)
	stepWaves(dt)
	stepFalls(dt)
	stepZones()
	stepGreats(dt)
	if #out > 0 then
		local list = out
		out = {}
		Net.Fx:FireAllClients(list)
	end
	pathAt += dt
	if pathAt >= 1 / 20 then
		pathAt = 0
		local flying: { number } = {}
		local function add(n: number, p: Vector3)
			table.insert(flying, n)
			table.insert(flying, math.round(p.X * 10) / 10)
			table.insert(flying, math.round(p.Y * 10) / 10)
			table.insert(flying, math.round(p.Z * 10) / 10)
		end
		for _, list in { Fight.shots, waves, falls, greats } do
			for _, s in list do
				add(s.id, s.p)
			end
		end
		if #flying > 0 then
			Net.Path:FireAllClients(flying)
		end
	end
end

-- Back on their feet at p, looking at the middle.
function Fight.place(f: Fighter, p: Vector3, look: Vector3?)
	f.down = false
	f.hp, f.breath, f.gain, f.power = Config.HEALTH, 100, 0, 1
	f.till = { shield = Fight.now + Config.SHIELD }
	f.wind, f.queue, f.rush, f.casts, f.paired = nil, nil, nil, {}, nil
	f.rest = 0
	f.shown.speed = nil
	local at = look or Vector3.new(0, p.Y, 0)
	f.root.CFrame = CFrame.lookAt(p, Vector3.new(at.X, p.Y, at.Z)) -- the rest of them is joined to it
	f.root.AssemblyLinearVelocity = Vector3.zero
	f.pos = p
	tell({ e = "back", id = f.id, p = p, at = Vector3.new(at.X, p.Y, at.Z) })
end
-- A place in the ring with nobody near it.
function Fight.spot(): Vector3
	local best, far = Vector3.new(0, 4, Config.RING.r - 12), -1
	for _ = 1, 10 do
		local a = rng:NextNumber(0, math.pi * 2)
		local p = Vector3.new(math.cos(a), 0, math.sin(a)) * (Config.RING.r - 12)
		local near = 999
		for _, f in Fight.list do
			if not f.down and not f.golem then
				near = math.min(near, (f.pos - p).Magnitude)
			end
		end
		if near > far then
			best, far = Vector3.new(p.X, 4, p.Z), near
		end
	end
	return best
end
function Fight.clear()
	for _, w in Fight.walls do
		fell(w)
	end
	for _, s in Fight.shots do
		s.dead = true
	end
	for _, z in Fight.zones do
		z.t = 0
	end
	for _, g in greats do
		g.gone = true
	end
	falls = {}
end

return Fight
