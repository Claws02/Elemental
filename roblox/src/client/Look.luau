--!strict
-- Every move as it is seen: where it comes from, how it goes, what it does where it lands, and what it leaves.
-- It draws what the server says happened, and decides nothing.
local CollectionService = game:GetService("CollectionService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local Config = require(ReplicatedStorage:WaitForChild("Shared").Config)
local Fx = require(script.Parent.Fx)
local Pose = require(script.Parent.Pose)
local Sound = require(script.Parent.Sound)

local Look = {}
local L = Config.LOOK :: any
local M = Enum.Material
local rng = Fx.rng
local v3 = Vector3.new
local UP = Vector3.yAxis
local STONE = { Color3.fromRGB(134, 116, 98), Color3.fromRGB(112, 98, 86), Color3.fromRGB(154, 134, 110) }
local CRUST = Color3.fromRGB(46, 34, 34)
local SMOKE = Color3.fromRGB(70, 62, 66)
local ICE = Color3.fromRGB(186, 236, 255)

-- Fighters by id → their model.
local models: { [number]: Model } = {}
Look.models = models
local function rootOf(id: number): BasePart?
	local m = models[id]
	local r = m and m:FindFirstChild("HumanoidRootPart")
	return if r and r:IsA("BasePart") then r else nil
end
local function handOf(id: number): Vector3
	local m = models[id]
	local h = m and (m:FindFirstChild("RightHand") or m:FindFirstChild("Right Arm"))
	if h and h:IsA("BasePart") then
		return h.Position
	end
	local r = rootOf(id)
	return if r then r.Position + r.CFrame.LookVector * 1.5 else Vector3.zero
end
local function posOf(id: number, or_: Vector3?): Vector3
	local r = rootOf(id)
	return if r then r.Position else or_ or Vector3.zero
end
local function stone(): Color3
	return STONE[rng:NextInteger(1, 3)]
end
local function strokeOf(mv: string): string
	local s = string.match(mv, "^(%a+)%.") or "tap"
	return if s == "wall" then "side" else s
end

-- ---------------------------------------------------------------- matter
local function flame(p: Vector3, v: Vector3, size: number, secs: number)
	Fx.puff(p, v + UP * 6, size, secs, L.fire.light, L.fire.main, M.Neon)
end
local function smoke(p: Vector3, v: Vector3, size: number, secs: number)
	Fx.puff(p, v + UP * 5, size, secs, SMOKE, Color3.fromRGB(120, 108, 108), M.SmoothPlastic, 0.25)
end
local function spray(p: Vector3, v: Vector3, size: number, secs: number)
	Fx.puff(p, v, size, secs, L.water.light, L.water.main, M.SmoothPlastic, 0.18)
end
local function dust(p: Vector3, v: Vector3, size: number, secs: number)
	Fx.puff(p, v, size, secs, Color3.fromRGB(190, 170, 140), Color3.fromRGB(150, 132, 110), M.SmoothPlastic, 0.2)
end
-- A burst of whatever it is, thrown out from p.
local function burst(p: Vector3, el: string, r: number, k: number)
	local n = Fx.n(math.clamp(5 + k * 6, 5, 18))
	Fx.spark(p, el, 8 + k * 10)
	for i = 1, n do
		local a = i / n * math.pi * 2 + rng:NextNumber(-0.3, 0.3)
		local out = v3(math.cos(a), rng:NextNumber(0.1, 0.9), math.sin(a))
		local at = p + out * r * 0.25
		if el == "fire" then
			flame(at, out * r * 2.6, r * 0.34 + 0.6, 0.5)
			if i % 3 == 0 then
				smoke(at + UP, out * r, r * 0.4 + 0.6, 0.9)
			end
		elseif el == "earth" then
			Fx.chunk(at, out * (16 + r * 2) + UP * 18, 0.5 + r * 0.1, 1.5, stone())
			if i % 2 == 0 then
				dust(at, out * r * 1.8, r * 0.3 + 0.6, 0.8)
			end
		elseif el == "water" then
			spray(at, out * r * 2.8 + UP * 8, r * 0.24 + 0.5, 0.55)
		else
			Fx.puff(at, out * r * 3.2, r * 0.2 + 0.3, 0.45, L.air.light, L.air.main, M.SmoothPlastic, 0.55)
		end
	end
	if el == "fire" then
		Fx.flash(p + UP * 2, L.fire.main, 14 + r * 2, 3, 0.4)
	end
end
-- The runes in the floor light up outwards from a strong blow, in the colour of what did it.
type Rune = { part: BasePart, at: Vector3, base: Color3, lit: boolean }
local runes: { Rune } = {}
local pulses: { { p: Vector3, color: Color3, t: number } } = {}
task.spawn(function()
	for _, x in CollectionService:GetTagged("Rune") do
		if x:IsA("BasePart") then
			table.insert(runes, { part = x, at = x.Position, base = x.Color, lit = false })
		end
	end
	CollectionService:GetInstanceAddedSignal("Rune"):Connect(function(x)
		if x:IsA("BasePart") then
			table.insert(runes, { part = x, at = x.Position, base = x.Color, lit = false })
		end
	end)
end)
local function pulse(p: Vector3, color: Color3)
	if #pulses < 3 then
		table.insert(pulses, { p = p, color = color, t = 0 })
	end
end

-- ---------------------------------------------------------------- what flies
type Flying = { id: number, p: Vector3, goal: Vector3, v: Vector3, seen: number, step: (f: Flying, dt: number) -> (), done: (f: Flying) -> (), t: number }
local flying: { [number]: Flying } = {}
local function fly(id: number, p: Vector3, step: (f: Flying, dt: number) -> (), done: (f: Flying) -> ())
	flying[id] = { id = id, p = p, goal = p, v = Vector3.zero, seen = Fx.clock, step = step, done = done, t = 0 }
end
local function land(id: number, p: Vector3?)
	local f = flying[id]
	if f then
		if p then
			f.p = p
		end
		flying[id] = nil
		f.done(f)
	end
end
function Look.path(list: { number })
	for i = 1, #list, 4 do
		local f = flying[list[i]]
		if f then
			local p = v3(list[i + 1], list[i + 2], list[i + 3])
			local gap = math.max(0.03, Fx.clock - f.seen)
			local v = (p - f.goal) / gap
			f.v = if v.Magnitude < 260 then v else f.v
			f.goal, f.seen = p, Fx.clock
		end
	end
end

local function parts(list: { { any } }): ({ BasePart }, { CFrame })
	local out: { BasePart }, at: { CFrame } = {}, {}
	for i, x in list do
		out[i] = Fx.take(x[1], x[2], x[3], x[4], x[5])
		at[i] = x[6] or CFrame.identity
	end
	return out, at
end
local function giveAll(list: { BasePart })
	for _, p in list do
		Fx.give(p)
	end
end

local SHOTS: { [string]: (e: any) -> () } = {}
SHOTS.fire = function(e: any)
	local r: number = e.r
	local ps = parts({ { "Ball", Vector3.one * r * 1.5, L.fire.light, M.Neon, 0 }, { "Ball", Vector3.one * r * 2.1, L.fire.main, M.Neon, 0.45 } })
	local lit = Fx.lamp(L.fire.main, 18, 2.4)
	local trail = 0
	fly(e.id, e.p, function(f: Flying, dt: number)
		local beat = 1 + math.sin(f.t * 40) * 0.08
		ps[1].Size = Vector3.one * r * 1.5 * beat
		ps[1].CFrame = CFrame.new(f.p)
		ps[2].CFrame = CFrame.new(f.p - f.v * 0.008)
		lit(f.p, 1)
		trail += dt
		if trail > 0.022 / Fx.q then
			trail = 0
			flame(f.p + Fx.around(r * 0.4), f.v * 0.12 + Fx.around(3), r * 1.1, 0.36)
			if rng:NextNumber() < 0.3 then
				smoke(f.p, Fx.around(2), r * 0.8, 0.7)
			end
		end
	end, function(f: Flying)
		giveAll(ps)
		lit(f.p, 0)
	end)
end
SHOTS.earth = function(e: any)
	local r: number = e.r
	local ps, at = parts({
		{ "Block", v3(1.7, 1.5, 1.6) * r, stone(), M.Slate, 0 },
		{ "Block", v3(1.1, 1.3, 1.5) * r, stone(), M.Slate, 0, CFrame.new(0.35 * r, 0.2 * r, 0.2 * r) * CFrame.Angles(0.6, 0.5, 0.2) },
		{ "Block", v3(1.4, 1, 1.2) * r, stone(), M.Slate, 0, CFrame.new(-0.35 * r, -0.2 * r, -0.2 * r) * CFrame.Angles(0.2, 0.9, 0.7) },
	})
	local turn = CFrame.identity
	local shed = 0
	fly(e.id, e.p, function(f: Flying, dt: number)
		turn = CFrame.Angles(-dt * 6, dt * 1.5, 0) * turn
		for i, p in ps do
			p.CFrame = CFrame.new(f.p) * turn * at[i]
		end
		shed += dt
		if shed > 0.07 / Fx.q then
			shed = 0
			dust(f.p - UP * r * 0.5, Fx.around(3), r * 0.5, 0.6)
			if rng:NextNumber() < 0.4 then
				Fx.chunk(f.p, f.v * 0.2 + Fx.around(6), 0.4, 0.9, stone())
			end
		end
	end, function()
		giveAll(ps)
	end)
end
SHOTS.water = function(e: any)
	local r: number = e.r
	local n = Fx.n(7)
	local ps: { BasePart } = {}
	for i = 1, n do
		ps[i] = Fx.take("Ball", Vector3.one * r * (1.6 - i * 0.14), L.water.main:Lerp(L.water.light, i / n), M.Glass, 0.2)
	end
	local back: { Vector3 } = {}
	fly(e.id, e.p, function(f: Flying)
		table.insert(back, 1, f.p)
		back[n * 2 + 2] = nil
		for i, p in ps do
			p.CFrame = CFrame.new((back[i * 2 - 1] or back[#back]) + UP * math.sin(f.t * 18 + i) * 0.25)
		end
		if rng:NextNumber() < 0.35 * Fx.q then
			spray(f.p, Fx.around(6), r * 0.4, 0.4)
		end
	end, function()
		giveAll(ps)
	end)
end
-- Air is seen by what it carries.
local function spiral(id: number, p: Vector3, r: number, high: number, color: Color3, hot: boolean?)
	local rings, per = Fx.n(5), 4
	local ps: { BasePart } = {}
	for i = 1, rings * per do
		ps[i] = Fx.take("Block", Vector3.one * 0.2, if i % 3 == 0 then L.air.light else color, if hot then M.Neon else M.SmoothPlastic, 0.35)
	end
	local bits: { { part: BasePart, a: number, h: number, s: number } } = {}
	for i = 1, Fx.n(7) do
		bits[i] = { part = Fx.take("Block", Vector3.one * rng:NextNumber(0.3, 0.8), stone(), M.Slate, 0), a = rng:NextNumber(0, 6), h = rng:NextNumber(0.1, 0.9), s = rng:NextNumber(7, 12) }
	end
	fly(id, p, function(f: Flying, dt: number)
		local foot = v3(f.p.X, 0.3, f.p.Z)
		local lean = v3(f.v.X, 0, f.v.Z) * 0.05
		for i, part in ps do
			local ring = (i - 1) // per
			local u = (ring + 0.5) / rings
			local wide = r * (0.35 + u * 0.95)
			local a = f.t * (13 - u * 5) + ((i - 1) % per) / per * math.pi * 2 + ring * 0.8
			local c = foot + UP * u * high - lean * (1 - u) * 2
			local a2 = a + 0.95
			Fx.bar(part, c + v3(math.cos(a), 0, math.sin(a)) * wide, c + v3(math.cos(a2), 0.12, math.sin(a2)) * wide, 0.28 + u * 0.4)
		end
		for _, b in bits do
			b.a += dt * b.s
			b.h = (b.h + dt * 0.35) % 1
			b.part.CFrame = CFrame.new(foot + UP * b.h * high + v3(math.cos(b.a), 0, math.sin(b.a)) * r * (0.5 + b.h)) * CFrame.Angles(b.a, b.a * 2, 0)
		end
		if rng:NextNumber() < 0.4 * Fx.q then
			dust(foot + Fx.around(r * 0.4), UP * 9 + Fx.around(6), 1, 0.6)
		end
	end, function(f: Flying)
		giveAll(ps)
		for _, b in bits do
			Fx.chunk(b.part.Position, Fx.around(14) + UP * 10, b.part.Size.X, 1.2, b.part.Color)
			Fx.give(b.part)
		end
		Fx.spark(f.p, "air", 14)
	end)
end
SHOTS.air = function(e: any)
	if e.mv == "wall.air" then -- shards of the wall, blown
		local ps = parts({ { "Wedge", v3(1.2, 2.4, 3.4), stone(), M.Slate, 0 } })
		fly(e.id, e.p, function(f: Flying)
			ps[1].CFrame = CFrame.lookAt(f.p, f.p + (if f.v.Magnitude > 1 then f.v else Vector3.zAxis)) * CFrame.Angles(0, 0, f.t * 14)
		end, function()
			giveAll(ps)
		end)
	else
		spiral(e.id, e.p, e.r, 13, L.air.main)
	end
end
-- What was your wall, on its way.
local function slab(e: any)
	local hot = e.el == "fire"
	local r: number = e.r
	local ps, at = parts({
		{ "Block", v3(r * 1.7, r * 1.1, 2.2), if hot then Color3.fromRGB(255, 104, 40) else stone(), if hot then M.Neon else M.Slate, 0 },
		{ "Block", v3(r * 0.9, r * 1.3, 2.7), if hot then CRUST else stone(), M.Slate, 0, CFrame.new(-r * 0.6, 0, 0) },
		{ "Block", v3(r * 0.8, r * 0.9, 2.8), if hot then CRUST else stone(), M.Slate, 0, CFrame.new(r * 0.6, -0.4, 0) },
	})
	local lit = if hot then Fx.lamp(L.fire.main, 22, 2.6) else nil
	fly(e.id, e.p, function(f: Flying)
		local dir = if f.v.Magnitude > 1 then f.v else Vector3.zAxis
		for i, p in ps do
			p.CFrame = CFrame.lookAt(f.p, f.p + dir) * CFrame.Angles(math.sin(f.t * 9) * 0.12, 0, math.sin(f.t * 7) * 0.08) * at[i]
		end
		if lit then
			lit(f.p, 1)
		end
		if rng:NextNumber() < 0.7 * Fx.q then
			if hot then
				flame(f.p + Fx.around(r * 0.5), Fx.around(4), 1.4, 0.4)
			elseif e.el == "water" then
				spray(f.p + Fx.around(r * 0.5) - UP * 1.5, -dir * 0.1 + Fx.around(6), 1.5, 0.5)
			else
				dust(v3(f.p.X, 0.6, f.p.Z) + Fx.around(2), Fx.around(5), 1.6, 0.7)
			end
		end
	end, function(f: Flying)
		giveAll(ps)
		if lit then
			lit(f.p, 0)
		end
		burst(f.p, "earth", 6, 1)
	end)
end

local FALLS: { [string]: (f: Flying, e: any) -> ((dt: number, high: number) -> (), () -> ()) } = {}
FALLS.fire = function(f: Flying, e: any)
	local r: number = e.r * 0.36
	local ps, at = parts({
		{ "Ball", Vector3.one * r * 2, CRUST, M.Slate, 0 },
		{ "Block", v3(1.5, 1.3, 1.6) * r, Color3.fromRGB(255, 96, 24), M.Neon, 0, CFrame.Angles(0.4, 0.3, 0.8) },
		{ "Block", v3(1.3, 1.7, 1.3) * r, CRUST, M.Slate, 0, CFrame.Angles(1, 0.2, 0.3) },
	})
	local lit = Fx.lamp(L.fire.main, 40, 3)
	return function(_: number, high: number)
		local p = f.p + v3(high * 0.35, high, 0)
		for i, x in ps do
			x.CFrame = CFrame.new(p) * CFrame.Angles(f.t * 3, f.t * 2, 0) * at[i]
		end
		lit(p, 1)
		for _ = 1, 2 do
			if rng:NextNumber() < Fx.q then
				flame(p + Fx.around(r * 0.8), v3(18, 34, 0) + Fx.around(6), r * 1.3, 0.5)
			end
		end
		if rng:NextNumber() < 0.5 * Fx.q then
			smoke(p + UP * r, v3(8, 16, 0), r * 1.2, 0.9)
		end
	end, function()
		giveAll(ps)
		lit(f.p, 0)
	end
end
FALLS.earth = function(f: Flying, e: any)
	local r: number = e.r * 0.42
	local ps, at = parts({ { "Block", v3(1.7, 2, 1.6) * r, stone(), M.Slate, 0 }, { "Block", v3(1.2, 1.3, 2) * r, stone(), M.Slate, 0, CFrame.Angles(0.5, 0.6, 0.2) } })
	return function(_: number, high: number)
		for i, x in ps do
			x.CFrame = CFrame.new(f.p + UP * (high + r)) * CFrame.Angles(f.t * 2.4, f.t, 0) * at[i]
		end
	end, function()
		giveAll(ps)
	end
end
FALLS.water = function(f: Flying, e: any)
	local n = Fx.n(8)
	local ps: { BasePart } = {}
	for i = 1, n do
		ps[i] = Fx.take("Ball", Vector3.one * e.r * rng:NextNumber(0.5, 0.95), L.water.main:Lerp(L.water.light, i / n), M.Glass, 0.2)
	end
	return function(_: number, high: number)
		for i, x in ps do
			local a = i * 2.4 + f.t * 3
			x.CFrame = CFrame.new(f.p + UP * (high + i * 2.3) + v3(math.cos(a), 0, math.sin(a)) * e.r * 0.22)
		end
	end, function()
		giveAll(ps)
	end
end
FALLS.air = function(f: Flying, e: any)
	local beat = 0
	return function(dt: number, high: number)
		beat -= dt
		if beat <= 0 then
			beat = 0.13
			local c = CFrame.new(f.p + UP * (high + 2))
			Fx.arc(function()
				return c
			end, e.r * 0.8, rng:NextNumber(0, 6), 5.4, 0.42, L.air.light, 0.5, 0.35)
			Fx.puff(f.p + UP * (high + 3), -UP * 40, 1.6, 0.4, L.air.light, L.air.main, M.SmoothPlastic, 0.5)
		end
	end, function() end
end

-- ---------------------------------------------------------------- great moves
local greats: { [number]: any } = {}
local GREATS: { [string]: (e: any) -> any } = {}

-- A hand of stone: a palm, a thumb, four fingers of three stones each. Open while it is led; a fist when it falls, and the fist stays.
GREATS.earth = function(e: any)
	local palm = parts({ { "Block", v3(9, 10, 4.4), stone(), M.Slate, 0 }, { "Block", v3(7, 9, 5), stone(), M.Slate, 0 }, { "Cylinder", v3(12, 6.4, 6.4), stone(), M.Slate, 0 }, { "Block", v3(3.4, 3.4, 0.4), Color3.fromRGB(96, 230, 196), M.Neon, 0 } })
	local fingers: { { p: { BasePart }, x: number, z: number, thumb: boolean } } = {}
	for i = 1, 5 do
		local thumb = i == 5
		local list: { BasePart } = {}
		for j = 1, 3 do
			list[j] = Fx.take("Block", (if thumb then v3(2.5, 3.6 - j * 0.3, 2.6) else v3(2, 3.8 - j * 0.4, 2.3)), stone(), M.Slate, 0)
		end
		fingers[i] = { p = list, x = if thumb then 5.4 else -4.9 + i * 2.05 - 0.2, z = 0, thumb = thumb }
	end
	local g = { curl = 0.15, want = 0.15, high = -16, goal = 9, fist = false, face = 0 }
	return {
		step = function(f: Flying, dt: number)
			g.high += (g.goal - g.high) * math.min(1, dt * (if g.fist then 16 else 5))
			g.curl += (g.want - g.curl) * math.min(1, dt * (if g.fist then 14 else 5))
			local v = v3(f.v.X, 0, f.v.Z)
			if v.Magnitude > 3 and not g.fist then
				g.face = math.atan2(-v.X, -v.Z)
			end
			local sway = CFrame.Angles(if g.fist then 0 else -0.16 + math.sin(f.t * 2) * 0.05, 0, if g.fist then 0 else math.sin(f.t * 1.4) * 0.08)
			local c = CFrame.new(f.p.X, g.high, f.p.Z) * CFrame.Angles(0, g.face, 0) * sway
			palm[1].CFrame = c
			palm[2].CFrame = c * CFrame.new(0, -0.6, 0.3) * CFrame.Angles(0, 0, 0.08)
			palm[3].CFrame = c * CFrame.new(0, -10, 0) * CFrame.Angles(0, 0, math.pi / 2)
			palm[4].CFrame = c * CFrame.new(0, 0, -2.6) * CFrame.Angles(0, 0, math.pi / 4)
			for i, x in fingers do
				local bend = g.curl * (if x.thumb then 0.8 else 1) + (if g.fist then 0 else math.sin(f.t * 3 + i) * 0.06)
				local j = c * (if x.thumb then CFrame.new(4.4, -1.5, -0.4) * CFrame.Angles(0, 0, -0.85) else CFrame.new(x.x, 4.8, 0) * CFrame.Angles(0, 0, (2.5 - i) * -0.07))
				for _, part in x.p do
					j *= CFrame.Angles(-bend * 1.5, 0, 0)
					part.CFrame = j * CFrame.new(0, part.Size.Y / 2, 0)
					j *= CFrame.new(0, part.Size.Y * 0.94, 0)
				end
			end
			if not g.fist and rng:NextNumber() < Fx.q * 0.8 then
				local foot = v3(f.p.X, 0.5, f.p.Z) + v3(rng:NextNumber(-5, 5), 0, rng:NextNumber(-5, 5))
				dust(foot, UP * 5 + Fx.around(5), 2, 0.8)
				Fx.chunk(foot, UP * 22 + Fx.around(12), 0.9, 1.2, stone())
			end
		end,
		fall = function()
			g.goal, g.want = 15, 1
			Fx.after(0.2, function()
				g.fist, g.goal = true, 5
			end)
		end,
		stays = true,
		done = function()
			for _, p in palm do
				Fx.chunk(p.Position, Fx.around(12) + UP * 12, 2.4, 1.6, p.Color)
				Fx.give(p)
			end
			for _, x in fingers do
				for _, p in x.p do
					Fx.chunk(p.Position, Fx.around(14) + UP * 10, 1.6, 1.6, p.Color)
					Fx.give(p)
				end
			end
		end,
	}
end
-- A serpent of water: one skin over the way its head went.
GREATS.water = function(e: any)
	local n = math.max(12, Fx.n(24))
	local ps: { BasePart } = {}
	for i = 1, n do
		local u = i / n
		ps[i] = Fx.take("Ball", Vector3.one * (6.4 * (1 - u * 0.72)), L.water.main:Lerp(if i % 3 == 0 then L.water.light else L.water.dark, 0.3), M.Glass, 0.12)
	end
	local head = parts({ { "Block", v3(5, 2.6, 7), L.water.main, M.Glass, 0.05 }, { "Ball", Vector3.one * 1.3, Color3.fromRGB(240, 255, 255), M.Neon, 0 }, { "Ball", Vector3.one * 1.3, Color3.fromRGB(240, 255, 255), M.Neon, 0 }, { "Wedge", v3(0.6, 3, 5), L.water.light, M.Glass, 0.15 }, { "Block", v3(4.2, 1, 5.6), L.water.dark, M.Glass, 0.1 } })
	local way: { Vector3 } = {}
	local g = { dive = 0 }
	return {
		step = function(f: Flying, dt: number)
			local a = f.t * 3.1
			local rise = math.min(1, f.t * 1.2)
			-- It winds round where it is led, up and over.
			local p = v3(f.p.X, 0, f.p.Z) + v3(math.cos(a) * 7, 0, math.sin(a) * 7) * (1 - g.dive) + UP * (rise * (9 + math.sin(f.t * 2.3) * 4) + (if g.dive > 0 then math.sin(math.min(1, g.dive * 1.15) * math.pi) * 20 - g.dive * 9 else 0))
			if g.dive > 0 then
				g.dive = math.min(1, g.dive + dt / 0.42)
			end
			table.insert(way, 1, p)
			way[n * 3 + 4] = nil
			local ahead = p - (way[4] or p)
			local c = CFrame.lookAt(p, p + (if ahead.Magnitude > 0.1 then ahead else Vector3.zAxis))
			head[1].CFrame = c * CFrame.new(0, 0.8, -1)
			head[2].CFrame = c * CFrame.new(1.9, 2, -2.4)
			head[3].CFrame = c * CFrame.new(-1.9, 2, -2.4)
			head[4].CFrame = c * CFrame.new(0, 2.9, 2)
			head[5].CFrame = c * CFrame.new(0, -1.5, -0.6) * CFrame.Angles(0.3 + math.sin(f.t * 5) * 0.12, 0, 0)
			for i, x in ps do
				x.CFrame = CFrame.new(way[i * 3] or way[#way])
			end
			if rng:NextNumber() < Fx.q then
				spray((way[rng:NextInteger(1, #way)]), Fx.around(8), 1.3, 0.6)
			end
		end,
		fall = function()
			g.dive = 0.01
		end,
		done = function()
			giveAll(ps)
			giveAll(head)
		end,
	}
end
-- A sun of your own, and the ground under it.
GREATS.fire = function(e: any)
	local ps = parts({ { "Ball", Vector3.one * 13, Color3.fromRGB(255, 236, 170), M.Neon, 0 }, { "Ball", Vector3.one * 16, L.fire.main, M.Neon, 0.55 }, { "Cylinder", v3(0.3, 12, 12), Color3.fromRGB(255, 120, 30), M.Neon, 0.35 } })
	local lit = Fx.lamp(L.fire.main, 60, 4)
	local spikes: { BasePart } = {}
	for i = 1, Fx.n(10) do
		spikes[i] = Fx.take("Wedge", v3(1.2, 6, 2.4), L.fire.light, M.Neon, 0.2)
	end
	local g = { high = 40, goal = 24 }
	return {
		step = function(f: Flying, dt: number)
			g.high += (g.goal - g.high) * math.min(1, dt * (if g.goal < 10 then 12 else 3))
			local p = v3(f.p.X, g.high, f.p.Z)
			local size = math.min(1, f.t * 1.4)
			local beat = 1 + math.sin(f.t * 9) * 0.03
			ps[1].Size = Vector3.one * 13 * size * beat
			ps[2].Size = Vector3.one * 16 * size * (2 - beat)
			ps[1].CFrame, ps[2].CFrame = CFrame.new(p), CFrame.new(p)
			ps[3].CFrame = CFrame.new(f.p.X, 0.15, f.p.Z) * CFrame.Angles(0, 0, math.pi / 2)
			for i, x in spikes do
				local a = i / #spikes * math.pi * 2 + f.t * 0.8
				local dir = v3(math.cos(a), math.sin(a * 2 + f.t) * 0.5, math.sin(a)).Unit
				x.CFrame = CFrame.lookAt(p + dir * (7.6 + math.sin(f.t * 6 + i) * 0.8) * size, p) * CFrame.Angles(math.pi / 2, 0, 0)
			end
			lit(p, 1)
			if rng:NextNumber() < Fx.q then
				flame(v3(f.p.X, 0.5, f.p.Z) + v3(rng:NextNumber(-6, 6), 0, rng:NextNumber(-6, 6)), UP * 12, 1.8, 0.6)
				flame(p + Fx.around(6), Fx.around(8), 2.4, 0.5)
			end
		end,
		fall = function()
			g.goal = 3
		end,
		done = function()
			giveAll(ps)
			giveAll(spikes)
			lit(Vector3.zero, 0)
		end,
	}
end
GREATS.air = function(e: any)
	local rings, per = math.max(5, Fx.n(9)), 5
	local ps: { BasePart } = {}
	for i = 1, rings * per do
		ps[i] = Fx.take("Block", Vector3.one, (if i % 4 == 0 then L.air.light else L.air.dark):Lerp(Color3.fromRGB(110, 122, 132), 0.35), M.SmoothPlastic, 0.3)
	end
	local bits: { any } = {}
	for i = 1, Fx.n(16) do
		bits[i] = { part = Fx.take("Block", Vector3.one * rng:NextNumber(0.6, 2), stone(), M.Slate, 0), a = rng:NextNumber(0, 6), h = rng:NextNumber(0, 1), s = rng:NextNumber(4, 8) }
	end
	local g = { k = 1 }
	return {
		step = function(f: Flying, dt: number)
			local grow = math.min(1, f.t * 1.3) * g.k
			local foot = v3(f.p.X, 0, f.p.Z)
			local lean = v3(f.v.X, 0, f.v.Z) * 0.08
			for i, part in ps do
				local ring = (i - 1) // per
				local u = (ring + 0.5) / rings
				local wide = (3 + u * u * 15) * grow
				local a = f.t * (9 - u * 5) + ((i - 1) % per) / per * math.pi * 2 + ring * 0.7
				local c = foot + UP * (u * 38 * grow) + lean * u * 3 + v3(math.sin(f.t * 2 + u * 4), 0, math.cos(f.t * 1.7 + u * 4)) * u * 2.4
				Fx.bar(part, c + v3(math.cos(a), 0, math.sin(a)) * wide, c + v3(math.cos(a + 0.9), 0.1, math.sin(a + 0.9)) * wide, 0.8 + u * 2.2)
			end
			for _, b in bits do
				b.a += dt * b.s
				b.h = (b.h + dt * 0.16) % 1
				b.part.CFrame = CFrame.new(foot + UP * b.h * 34 * grow + v3(math.cos(b.a), 0, math.sin(b.a)) * (4 + b.h * 14) * grow) * CFrame.Angles(b.a, b.a * 1.6, 0)
			end
			if rng:NextNumber() < Fx.q then
				dust(foot + v3(rng:NextNumber(-6, 6), 0.6, rng:NextNumber(-6, 6)), UP * 12 + Fx.around(12), 2.2, 0.8)
			end
		end,
		fall = function()
			Fx.run(0.42, function(k)
				g.k = 1 + k * 0.5
			end)
		end,
		done = function()
			giveAll(ps)
			for _, b in bits do
				Fx.chunk(b.part.Position, Fx.around(40), b.part.Size.X, 1.8, b.part.Color)
				Fx.give(b.part)
			end
		end,
	}
end

-- ---------------------------------------------------------------- walls and ground
local walls: { [number]: { parts: { BasePart }, at: { CFrame } } } = {}
local zones: { [number]: { step: (dt: number) -> (), done: () -> () } } = {}
local function ground(color: Color3, material: Enum.Material, see: number, p: Vector3, r: number, y: number): BasePart
	local x = Fx.take("Cylinder", v3(0.16, 0.2, 0.2), color, material, see)
	Fx.run(0.35, function(k)
		x.Size = v3(0.16, r * 2 * k, r * 2 * k)
		x.CFrame = CFrame.new(p.X, y, p.Z) * CFrame.Angles(0, 0, math.pi / 2)
	end, function()
		x.Size = v3(0.16, r * 2, r * 2)
	end)
	return x
end
local ZONES: { [string]: (e: any) -> ((number) -> (), () -> ()) } = {}
ZONES.lava = function(e: any)
	local pool = ground(Color3.fromRGB(255, 104, 20), M.Neon, 0, e.p, e.r, 0.1)
	local crust: { BasePart } = {}
	for i = 1, Fx.n(9) do
		local a, d = rng:NextNumber(0, 6.3), rng:NextNumber(0.2, 0.95) * e.r
		crust[i] = Fx.take("Block", v3(rng:NextNumber(1.4, 3), 0.4, rng:NextNumber(1.4, 3)), CRUST, M.Slate, 0)
		crust[i].CFrame = CFrame.new(e.p + v3(math.cos(a) * d, 0.16, math.sin(a) * d)) * CFrame.Angles(0, a, 0)
	end
	local lit = Fx.lamp(L.fire.main, e.r * 3, 1.6)
	return function()
		lit(e.p + UP * 2, 0.8 + math.sin(Fx.clock * 5) * 0.15)
		if rng:NextNumber() < 0.45 * Fx.q then
			flame(e.p + v3(rng:NextNumber(-e.r, e.r) * 0.7, 0.3, rng:NextNumber(-e.r, e.r) * 0.7), UP * 5, 1.2, 0.6)
		end
	end, function()
		Fx.give(pool)
		giveAll(crust)
		lit(e.p, 0)
	end
end
ZONES.mist = function(e: any)
	local ps: { { part: BasePart, a: number, d: number, s: number, h: number } } = {}
	for i = 1, Fx.n(16) do
		ps[i] = { part = Fx.take("Ball", Vector3.one, Color3.fromRGB(222, 238, 244), M.SmoothPlastic, 0.45), a = i * 2.4, d = math.sqrt(i / 16) * e.r * 0.9, s = rng:NextNumber(4, 7.5), h = rng:NextNumber(1, 4.5) }
	end
	local born = Fx.clock
	return function()
		local k = math.min(1, (Fx.clock - born) * 3)
		for _, x in ps do
			local a = x.a + Fx.clock * 0.35
			x.part.Size = Vector3.one * x.s * k
			x.part.CFrame = CFrame.new(e.p + v3(math.cos(a) * x.d, x.h, math.sin(a) * x.d))
		end
	end, function()
		for _, x in ps do
			Fx.puff(x.part.Position, UP * 3, x.s, 0.6, x.part.Color, x.part.Color, M.SmoothPlastic, 0.5)
			Fx.give(x.part)
		end
	end
end
ZONES.flood = function(e: any)
	local pool = ground(L.water.main, M.Glass, 0.3, e.p, e.r, 0.3)
	return function()
		if rng:NextNumber() < 0.5 * Fx.q then
			local a, d = rng:NextNumber(0, 6.3), rng:NextNumber(0, e.r)
			Fx.disc(e.p + v3(math.cos(a) * d, 0.35, math.sin(a) * d), 0.3, 2.6, 0.7, L.water.light, 0.6)
		end
	end, function()
		Fx.give(pool)
	end
end
ZONES.lift = function(e: any)
	local beat = 0
	return function(dt: number)
		beat -= dt
		if beat <= 0 then
			beat = 0.16
			local born = Fx.clock
			Fx.arc(function()
				return CFrame.new(e.p + UP * ((Fx.clock - born) * 26 + 0.5))
			end, e.r * 0.8, rng:NextNumber(0, 6), 4.6, 0.8, L.air.light, 0.4, 0.4)
			dust(e.p + Fx.around(3) + UP, UP * 26, 0.9, 0.7)
		end
	end, function() end
end

-- ---------------------------------------------------------------- what the server says happened
local ON: { [string]: (e: any) -> () } = {}
Look.me = 0
Look.told = nil :: ((e: any) -> ())? -- the screen listens too
local function near(p: Vector3): number -- 1 beside you, 0 far off
	local r = rootOf(Look.me)
	return if r then math.clamp(1 - ((r.Position - p).Magnitude - 10) / 70, 0, 1) else 0
end

ON.wind = function(e: any)
	local m = models[e.id]
	if not m then
		return
	end
	local stroke = strokeOf(e.mv)
	Pose.wind(m, stroke, e.side, e.secs)
	Sound.play("gather", handOf(e.id), 0.35, 1.2 - math.clamp(e.swing, -1, 1) * 0.25)
	-- The element gathers in the hand, bigger for a hard one.
	local color = L[e.el]
	local ball = Fx.take("Ball", Vector3.one * 0.1, color.main, if e.el == "fire" then M.Neon elseif e.el == "water" then M.Glass elseif e.el == "earth" then M.Slate else M.SmoothPlastic, if e.el == "air" then 0.4 else 0.05)
	local size = 1.5 * (1 + math.max(0, e.swing) * 0.5)
	Fx.run(e.secs, function(k)
		ball.Size = Vector3.one * (0.2 + size * k)
		ball.CFrame = CFrame.new(handOf(e.id)) * CFrame.Angles(k * 8, k * 5, 0)
	end, function()
		Fx.give(ball)
	end)
	for _ = 1, Fx.n(5) do
		local from = handOf(e.id) + Fx.around(3.4)
		local bit = Fx.take("Ball", Vector3.one * 0.4, color.light, if e.el == "fire" then M.Neon else M.SmoothPlastic, 0.1)
		Fx.run(e.secs * rng:NextNumber(0.7, 1), function(k)
			bit.CFrame = CFrame.new(from:Lerp(handOf(e.id), k * k))
			bit.Size = Vector3.one * (0.5 * (1 - k * 0.6))
		end, function()
			Fx.give(bit)
		end)
	end
end

local GO: { [string]: (e: any, p: Vector3, m: Model) -> () } = {}
GO["tap.still"] = function(e: any, p: Vector3)
	Fx.flash(p + e.d * 2, L.fire.main, 14, 2.4, 0.2)
	Sound.play("flame", p, 0.7, 1.3)
end
GO["up.still"] = function(e: any, p: Vector3)
	-- Torn out of a hole it leaves.
	local at = v3(p.X, 0.2, p.Z) + e.d * 4
	burst(at, "earth", 4, 0.4)
	local hole = ground(Color3.fromRGB(58, 48, 42), M.Slate, 0, at, 2.6, 0.08)
	Fx.after(3, function()
		Fx.give(hole)
	end)
	Sound.play("rock", p, 0.7, 1)
end
local function trail(id: number, secs: number, each: (Vector3, Vector3) -> ())
	local last = posOf(id)
	Fx.run(secs, function()
		local now = posOf(id, last)
		if (now - last).Magnitude > 0.8 then
			each(now, (now - last).Unit)
			last = now
		end
	end)
end
GO["tap.toward"] = function(e: any, p: Vector3, m: Model)
	Pose.let(m, "rush", e.side, 0.45)
	Sound.play("flame", p, 0.9, 0.9)
	local lit = Fx.lamp(L.fire.main, 20, 2.4)
	Fx.after(0.5, function()
		lit(p, 0)
	end)
	trail(e.id, 0.48, function(at: Vector3, dir: Vector3)
		lit(at, 1)
		for _ = 1, 2 do
			flame(at + Fx.around(1.4) - UP, -dir * 12 + Fx.around(4), 2.2, 0.45)
		end
		flame(v3(at.X, 0.4, at.Z), Vector3.zero, 1.6, 0.9)
	end)
end
GO["tap.back"] = function(e: any, p: Vector3)
	Sound.play("boom", p, 0.7, 1.4)
	Fx.flash(p + e.d * 6, L.fire.main, 28, 3, 0.35)
	for _ = 1, Fx.n(18) do
		local a = rng:NextNumber(-0.85, 0.85)
		local d = CFrame.Angles(0, a, 0):VectorToWorldSpace(e.d)
		flame(p + d * 2, d * rng:NextNumber(26, 58), 2.6, 0.5)
	end
	Fx.spark(p + e.d * 5, "fire", 20)
end
GO["up.toward"] = function(_: any, p: Vector3)
	Sound.play("rock", p, 0.9, 0.8)
	Fx.shake(near(p) * 0.35)
end
GO["up.back"] = function(_: any, p: Vector3)
	Sound.play("rock", p, 0.8, 0.7)
end
GO["side.still"] = function(e: any, p: Vector3)
	Sound.play("splash", p, 0.6, 1.3)
	-- A rope of water swung round from that side.
	local n = math.max(8, Fx.n(15))
	local ps: { BasePart } = {}
	for i = 1, n do
		ps[i] = Fx.take("Ball", Vector3.one * (1.9 - i / n * 1.1), L.water.main:Lerp(L.water.light, i / n), M.Glass, 0.15)
	end
	local yaw = math.atan2(-e.d.X, -e.d.Z)
	local s = if e.side < 0 then -1 else 1
	local reach = 25 * (e.k or 1)
	Fx.run(0.42, function(k)
		local c = handOf(e.id)
		for i, x in ps do
			local u = i / n
			-- The tip comes after the hand, and the whole of it curls.
			local a = yaw + s * (1.25 - math.clamp(k * 1.5 - u * 0.42, 0, 1) * 2.5)
			local r = reach * u * math.sin(math.min(1, k * 2.4) * math.pi / 2)
			x.CFrame = CFrame.new(c.X - math.sin(a) * r, 2.6 + math.sin(u * 6 + k * 9) * 0.7, c.Z - math.cos(a) * r)
			x.Transparency = 0.15 + math.max(0, k - 0.7) * 2.6
		end
		local tip = ps[n].Position
		if rng:NextNumber() < Fx.q then
			spray(tip, Fx.around(8), 0.9, 0.4)
		end
	end, function()
		giveAll(ps)
	end)
end
GO["side.toward"] = function(e: any, p: Vector3, m: Model)
	Pose.let(m, "rush", e.side, 0.65)
	Sound.play("splash", p, 0.9, 0.8)
	trail(e.id, 0.7, function(at: Vector3, dir: Vector3)
		local right = v3(-dir.Z, 0, dir.X)
		for i = -2, 2 do
			spray(v3(at.X, 1 + (2 - math.abs(i)) * 0.9, at.Z) + right * i * 1.5 + dir * 2, dir * 14 + UP * 5, 2.4 - math.abs(i) * 0.3, 0.42)
		end
	end)
end
GO["side.back"] = function(_: any, p: Vector3)
	Sound.play("splash", p, 0.5, 0.6)
end
GO["circle.still"] = function(_: any, p: Vector3)
	Sound.play("wind", p, 0.8, 1)
end
GO["circle.toward"] = function(e: any, p: Vector3, m: Model)
	Pose.let(m, "rush", e.side, 0.4)
	Sound.play("wind", p, 0.9, 1.4)
	trail(e.id, 0.5, function(at: Vector3, dir: Vector3)
		Fx.arc(function()
			return CFrame.lookAt(at, at + dir) * CFrame.Angles(math.pi / 2, 0, 0)
		end, 2.4, rng:NextNumber(0, 6), 4.4, 0.32, L.air.light, 0.3, 0.3)
		dust(v3(at.X, 0.5, at.Z), Fx.around(5), 1.1, 0.5)
	end)
end
GO["circle.back"] = function(e: any, p: Vector3)
	Sound.play("wind", p, 0.9, 1.2)
	local s = if e.side < 0 then -1 else 1
	for i = 0, 6 do
		Fx.after(i * 0.15, function()
			Fx.arc(function()
				return CFrame.new(posOf(e.id, p) + UP * (i % 3 - 1) * 1.7)
			end, 4.6, i * 1.4, 5.2 * s, 0.4, L.air.light, 0.42, 0.3)
		end)
	end
	Fx.disc(v3(p.X, 0, p.Z), 1, 9, 0.4, L.air.main, 0.55)
end
ON.go = function(e: any)
	local m, p = models[e.id], posOf(e.id)
	if m then
		Pose.let(m, strokeOf(e.mv), e.side, 0.3)
		local f = GO[e.mv]
		if f then
			f(e, p, m)
		elseif string.sub(e.mv, 1, 5) == "wall." then
			Sound.play("rock", p, 1, 0.9)
			Fx.shake(near(p) * 0.4)
		elseif string.sub(e.mv, 1, 5) == "down." then
			Sound.play("gather", p, 0.6, 0.6)
		end
	end
end
ON.shot = function(e: any)
	if e.look == "slab" and e.mv ~= "wall.air" then
		slab(e)
	else
		SHOTS[e.el](e)
	end
end
ON.unshot = function(e: any)
	land(e.id, e.p)
	burst(e.p, "air", 1.5, 0.1)
end
ON.wave = function(e: any)
	-- The ground splits toward them: teeth of stone, one row after another, that sink back.
	local last = e.p
	fly(e.id, e.p, function(f: Flying)
		if (f.p - last).Magnitude > 2.6 then
			local dir = (f.p - last).Unit
			last = f.p
			local right = v3(-dir.Z, 0, dir.X)
			for i = -1, 1 do
				local at = v3(f.p.X, 0, f.p.Z) + right * i * e.r * 0.5 + dir * rng:NextNumber(-1, 1)
				local high = rng:NextNumber(3.4, 5.6) * (if i == 0 then 1.2 else 0.8)
				local tooth = Fx.take("Wedge", v3(1.5, high, 2.2), stone(), M.Slate, 0)
				local turn = CFrame.lookAt(Vector3.zero, dir) * CFrame.Angles(0.35, 0, i * 0.3)
				Fx.run(1.05, function(k)
					local up = if k < 0.14 then k / 0.14 elseif k < 0.6 then 1 else 1 - (k - 0.6) / 0.4
					tooth.CFrame = CFrame.new(at + UP * (up * high * 0.9 - high * 0.5)) * turn
				end, function()
					Fx.give(tooth)
				end)
			end
			dust(f.p + UP * 0.8, UP * 8 + Fx.around(6), 1.8, 0.7)
		end
	end, function() end)
end
ON.unwave = function(e: any)
	land(e.id)
end
ON.fall = function(e: any)
	local shade = Fx.take("Cylinder", v3(0.1, 1, 1), Color3.fromRGB(12, 10, 16), M.SmoothPlastic, 0.8)
	local step: (number, number) -> ()
	local done: () -> ()
	fly(e.id, e.p, function(f: Flying, dt: number)
		local k = math.clamp(f.t / e.secs, 0, 1)
		-- Its shadow shows where, darker as it comes: no ring needed.
		local r = e.r * (0.5 + k * 0.5)
		shade.Size = v3(0.1, r * 2, r * 2)
		shade.Transparency = 0.85 - k * 0.45
		shade.CFrame = CFrame.new(f.p.X, 0.12, f.p.Z) * CFrame.Angles(0, 0, math.pi / 2)
		step(dt, (1 - k) ^ 1.3 * 70)
	end, function()
		Fx.give(shade)
		done()
	end)
	step, done = FALLS[e.el](flying[e.id], e)
end
ON.land = function(e: any)
	land(e.id, e.p)
	if e.stopped then
		burst(e.p + UP * 8, e.el, e.r * 0.6, 1)
		Sound.play("rock", e.p, 0.8, 1.2)
		return
	end
	burst(e.p + UP, e.el, e.r, 1.6)
	Fx.disc(e.p, 1, e.r * 1.35, 0.45, L[e.el].light, 0.4)
	Fx.shake(near(e.p) * (if e.mv == "down.fire" then 0.9 else 0.5))
	Sound.play(if e.el == "water" then "splash" elseif e.el == "air" then "wind" else "boom", e.p, 1, if e.mv == "down.earth" then 1.3 else 0.9)
	pulse(e.p, L[e.el].main)
	if e.el == "fire" then
		local scorch = ground(Color3.fromRGB(42, 30, 28), M.Slate, 0.15, e.p, e.r * 0.7, 0.07)
		Fx.after(4, function()
			Fx.give(scorch)
		end)
	end
end
ON.wall = function(e: any)
	local list: { BasePart }, at: { CFrame } = {}, {}
	for i = -2, 2 do
		local high = e.high * rng:NextNumber(0.82, 1.08) * (1 - math.abs(i) * 0.05)
		local p = Fx.take("Block", v3(e.wide / 5 + 0.5, high, rng:NextNumber(2.2, 3)), stone(), M.Slate, 0)
		p.CastShadow = true
		table.insert(list, p)
		table.insert(at, e.cf * CFrame.new(i * e.wide / 5, (high - e.high) / 2, math.abs(i) * 0.45) * CFrame.Angles(0, -i * 0.13, rng:NextNumber(-0.04, 0.04)))
	end
	walls[e.id] = { parts = list, at = at }
	Fx.run(0.3, function(k)
		local up = 1 - (1 - k) ^ 3
		for i, p in list do
			local mine = math.clamp(up * 1.5 - math.abs(i - 3) * 0.16, 0, 1)
			p.CFrame = at[i] - UP * (1 - mine) * e.high
		end
	end, function()
		if walls[e.id] then
			for i, p in list do
				p.CFrame = at[i]
			end
		end
	end)
	for _, c in at do
		dust(v3(c.X, 0.6, c.Z), UP * 6 + Fx.around(5), 2, 0.8)
	end
	Fx.shake(near(e.cf.Position) * 0.3)
end
ON.crack = function(e: any)
	burst(e.p, "earth", 3, 0.3)
	burst(e.p, e.el, 2.4, 0.3)
	Sound.play("rock", e.p, 0.7, 1.3)
	local w = walls[e.id]
	if w then -- it leans and darkens as it goes
		for i, p in w.parts do
			p.Color = p.Color:Lerp(Color3.fromRGB(70, 60, 54), 0.25)
			p.CFrame = w.at[i] * CFrame.Angles(rng:NextNumber(-0.08, 0.08) * (1 - e.k), 0, rng:NextNumber(-0.08, 0.08) * (1 - e.k))
		end
	end
end
ON.unwall = function(e: any)
	local w = walls[e.id]
	walls[e.id] = nil
	if w then
		for _, p in w.parts do
			for j = 1, 2 do
				Fx.chunk(p.Position + UP * (j * 2 - 3), Fx.around(9) + UP * 6, 1.7, 1.5, p.Color)
			end
			p.CastShadow = false
			Fx.give(p)
		end
	end
end
ON.zone = function(e: any)
	local step, done = ZONES[e.kind](e)
	zones[e.id] = { step = step, done = done }
end
ON.unzone = function(e: any)
	local z = zones[e.id]
	if z then
		zones[e.id] = nil
		z.done()
	end
end
ON.meet = function(e: any)
	local a, b = e.a, e.b
	burst(e.p, a, 3, 0.6)
	burst(e.p, b, 3, 0.6)
	if (a == "fire" and b == "water") or (a == "water" and b == "fire") then
		for _ = 1, Fx.n(8) do
			Fx.puff(e.p, Fx.around(9) + UP * 7, 2.6, 0.9, Color3.fromRGB(240, 246, 248), Color3.fromRGB(214, 224, 230), M.SmoothPlastic, 0.3)
		end
	end
	Fx.flash(e.p, L[a].light, 18, 2.4, 0.25)
	Sound.play("clash", e.p, 0.8, 1)
end
ON.turned = function(e: any)
	burst(e.p, "air", 4, 0.8)
	Fx.disc(e.p, 0.5, 5, 0.25, L.air.light, 0.3)
	Sound.play("wind", e.p, 1, 1.6)
end
ON.guarded = function(e: any)
	burst(posOf(e.to), "air", 3, 0.3)
end
ON.hit = function(e: any)
	local m = models[e.to]
	local r = rootOf(e.to)
	local p = if r then r.Position else e.p
	local k = math.clamp((e.k - 5) / 18, 0, 1)
	burst(p, e.el, 1.8 + k * 2.6, 0.3 + k)
	if m then
		Pose.hurt(m)
	end
	Sound.play("hit", p, 0.5 + k * 0.5, 1.25 - k * 0.4)
	if e.to == Look.me or e.by == Look.me then
		Fx.shake(0.12 + k * 0.6)
	end
	if k > 0.5 then
		pulse(p, L[e.el].main)
	end
end
ON.pair = function(e: any)
	local p = posOf(e.to, e.p)
	local pair: any = nil
	for _, x in Config.PAIRS do
		if x.name == e.name then
			pair = x
		end
	end
	Fx.flash(p + UP * 2, pair.color, 30, 3, 0.4)
	Fx.disc(p - UP * 2.8, 1, 11, 0.45, pair.color, 0.35)
	Fx.shake(near(p) * 0.6)
	pulse(p, pair.color)
	Sound.play("pair", p, 1, 1)
	local n = Fx.n(16)
	for i = 1, n do
		local a = i / n * math.pi * 2
		local out = v3(math.cos(a), 0.3, math.sin(a))
		if e.name == "Freeze" then
			Fx.chunk(p, out * 22 + UP * 14, 0.8, 1, ICE, M.Glass, "Wedge")
		elseif e.name == "Firestorm" then
			-- Round and up.
			local born = Fx.clock
			for j = 1, 2 do
				Fx.after(j * 0.05 + i * 0.03, function()
					local w = a + (Fx.clock - born) * 9
					flame(v3(p.X, 0, p.Z) + v3(math.cos(w) * 5, i * 0.7, math.sin(w) * 5), v3(-math.sin(w), 0.6, math.cos(w)) * 26, 2.6, 0.6)
				end)
			end
		elseif e.name == "Steam" then
			Fx.puff(p + out * 2, out * 12 + UP * 6, 3.4, 1.2, Color3.fromRGB(244, 248, 250), Color3.fromRGB(214, 222, 228), M.SmoothPlastic, 0.25)
		elseif e.name == "Mud" then
			Fx.chunk(p, out * 16 + UP * 16, 1, 1.4, Color3.fromRGB(96, 68, 44), M.Slate, "Ball")
		elseif e.name == "Sandstorm" then
			Fx.puff(p + out * 4, v3(-math.sin(a), 0.2, math.cos(a)) * 30, 3, 0.9, Color3.fromRGB(226, 196, 138), Color3.fromRGB(196, 164, 112), M.SmoothPlastic, 0.2)
		else
			flame(p + out * 3 - UP * 2, out * 8 + UP * 10, 1.8, 0.7)
			Fx.chunk(p - UP * 2, out * 14 + UP * 20, 0.8, 1.2, CRUST)
		end
	end
end
ON.finish = function(e: any)
	local p = posOf(e.to, e.p)
	Fx.shake(near(p) * 1)
	Sound.play("boom", p, 1, 0.8)
	Fx.disc(v3(p.X, 0, p.Z), 1, 14, 0.5, Color3.new(1, 1, 1), 0.3)
	if e.name == "Shatter" then
		for _ = 1, Fx.n(20) do
			Fx.chunk(p, Fx.around(34) + UP * 16, 1.3, 1.4, ICE, M.Glass, "Wedge")
		end
	elseif e.name == "Fire Tornado" or e.name == "Eruption" then
		burst(p, "fire", 9, 2)
		for i = 1, Fx.n(16) do
			flame(v3(p.X, i * 0.6, p.Z) + Fx.around(3), UP * 40, 3, 0.7)
		end
	else
		burst(p, "earth", 9, 2)
		burst(p, "water", 6, 1)
	end
end
ON.shatter = function(e: any)
	local p = posOf(e.id, e.p)
	for _ = 1, Fx.n(14) do
		Fx.chunk(p, Fx.around(22) + UP * 12, 1.1, 1.2, ICE, M.Glass, "Wedge")
	end
	Sound.play("ice", p, 1, 1)
end
ON.struggle = function(e: any)
	local p = posOf(e.id)
	Fx.chunk(p, Fx.around(12) + UP * 8, 0.6, 0.8, ICE, M.Glass, "Wedge")
	Sound.play("ice", p, 0.5, 1.6)
end
ON.broke = function(e: any)
	local p = handOf(e.id)
	Fx.puff(p, UP * 4, 2, 0.5, Color3.new(1, 1, 1), Color3.fromRGB(160, 160, 170), M.SmoothPlastic, 0.4)
	Sound.play("clash", p, 0.6, 1.5)
end
ON.ko = function(e: any)
	local p = posOf(e.id, e.p)
	local m = models[e.id]
	local el = (m and m:GetAttribute("Used")) or "fire"
	Fx.disc(v3(p.X, 0, p.Z), 1, 12, 0.5, L[el].light, 0.25)
	pulse(p, L[el].light)
	Sound.play("ko", p, 1, 1)
	-- They go up in their own element, once they have lain there.
	Fx.after(1.6, function()
		if m and m:GetAttribute("Down") then
			local q = posOf(e.id, p)
			for _ = 1, Fx.n(22) do
				Fx.puff(q + Fx.around(2) - UP * 1.5, UP * rng:NextNumber(8, 26) + Fx.around(5), 0.9, 1.1, L[el].light, L[el].main, M.Neon)
			end
			for _, x in m:GetDescendants() do
				if x:IsA("BasePart") then
					x.LocalTransparencyModifier = 1
				end
			end
		end
	end)
end
ON.back = function(e: any)
	local m = models[e.id]
	if m then
		for _, x in m:GetDescendants() do
			if x:IsA("BasePart") then
				x.LocalTransparencyModifier = 0
			end
		end
	end
	Fx.disc(v3(e.p.X, 0, e.p.Z), 5, 0.4, 0.4, Color3.fromRGB(220, 250, 240), 0.3)
	Fx.spark(e.p, "wind", 16)
end
ON.great = function(e: any)
	local g = GREATS[e.el](e)
	greats[e.id] = g
	fly(e.id, e.p, g.step, g.done)
	local m = models[e.by]
	if m then
		Pose.let(m, "great", 1, 6)
	end
	Fx.shake(near(e.p) * 0.8 + 0.2)
	Sound.play("great", e.p, 1, 1)
	pulse(e.p, L[e.el].main)
end
ON.ungreat = function(e: any)
	local g = greats[e.id]
	if not g then
		return
	end
	if e.broken or e.gone then
		greats[e.id] = nil
		land(e.id)
		Sound.play("rock", e.p or Vector3.zero, 0.8, 0.8)
	else
		g.fall()
	end
end
ON.strike = function(e: any)
	burst(e.p + UP * 2, e.el, e.r * 0.8, 2.6)
	burst(e.p + UP * 1, if e.el == "water" then "water" else "earth", e.r * 0.6, 2)
	Fx.disc(e.p, 2, e.r * 1.6, 0.7, L[e.el].light, 0.2)
	Fx.disc(e.p, 1, e.r * 1.1, 0.5, Color3.new(1, 1, 1), 0.45)
	Fx.shake(0.4 + near(e.p) * 0.9)
	Sound.play("boom", e.p, 1, 0.6)
	pulse(e.p, L[e.el].light)
	local g = greats[e.id]
	if g and not g.stays then
		greats[e.id] = nil
		land(e.id)
	end
end
ON.push = function() end

function Look.happen(list: { any })
	for _, e in list do
		local f = ON[e.e]
		if f then
			local ok, err = pcall(f, e)
			if not ok then
				warn("ELEMENTAL: drawing " .. tostring(e.e) .. " failed: " .. tostring(err))
			end
		end
		if Look.told then
			Look.told(e)
		end
	end
end

-- ---------------------------------------------------------------- what is on a body
type Worn = { ice: { BasePart }?, orbs: { BasePart }, ring: BasePart?, shield: BasePart?, crown: { BasePart }? }
local worn: { [Model]: Worn } = {}
local function wear(m: Model, dt: number)
	local r = m:FindFirstChild("HumanoidRootPart")
	if not r or not r:IsA("BasePart") then
		return
	end
	local w: Worn = worn[m] or { orbs = {} }
	worn[m] = w
	local p = r.Position
	local down = m:GetAttribute("Down")
	-- Ice stands on them till it breaks.
	if m:GetAttribute("Held") == "frozen" then
		if not w.ice then
			local ice: { BasePart } = {}
			w.ice = ice
			for i = 1, 6 do
				local x = Fx.take(if i > 3 then "Wedge" else "Block", v3(rng:NextNumber(2, 3), rng:NextNumber(3, 6), rng:NextNumber(1.8, 2.6)), ICE, M.Glass, 0.35)
				local a = i / 6 * math.pi * 2
				x.CFrame = CFrame.new(p + v3(math.cos(a) * 0.8, -1.6 + x.Size.Y * 0.32, math.sin(a) * 0.8)) * CFrame.Angles(rng:NextNumber(-0.25, 0.25), a, rng:NextNumber(-0.25, 0.25))
				table.insert(ice, x)
			end
			Sound.play("ice", p, 0.9, 0.8)
		end
	elseif w.ice then
		giveAll(w.ice)
		w.ice = nil
	end
	if m:GetAttribute("Burning") and rng:NextNumber() < 0.5 * Fx.q then
		flame(p + Fx.around(1.2), UP * 6 - r.AssemblyLinearVelocity * 0.1, 1, 0.45)
	end
	if m:GetAttribute("Wet") and rng:NextNumber() < 0.12 * Fx.q then
		Fx.chunk(p + Fx.around(1), Vector3.zero, 0.28, 0.5, L.water.light, M.Glass, "Ball")
	end
	-- The element waiting in their hands goes round them, for the next to join.
	local mark = m:GetAttribute("Mark")
	if type(mark) == "string" and mark ~= "" and not down then
		if #w.orbs == 0 then
			for i = 1, 2 do
				w.orbs[i] = Fx.take("Ball", Vector3.one * 0.7, L[mark].main, if mark == "fire" then M.Neon elseif mark == "water" then M.Glass else M.SmoothPlastic, 0.05)
			end
		end
		for i, x in w.orbs do
			local a = Fx.clock * 4 + i * math.pi
			x.Color = L[mark].main
			x.CFrame = CFrame.new(p + v3(math.cos(a) * 2.7, math.sin(Fx.clock * 3 + i) * 0.5, math.sin(a) * 2.7))
		end
	elseif #w.orbs > 0 then
		giveAll(w.orbs)
		w.orbs = {}
	end
	-- Power shows underfoot: a ring at II, a brighter one at III.
	local power = m:GetAttribute("Power") or 1
	if power > 1 and not down then
		local ring = w.ring or Fx.take("Cylinder", v3(0.08, 5, 5), Color3.new(1, 1, 1), M.Neon, 0.6)
		w.ring = ring
		ring.Color = L[m:GetAttribute("Used") or "fire"].light
		ring.Transparency = if power > 2 then 0.35 else 0.65
		local s = (if power > 2 then 6.6 else 5) + math.sin(Fx.clock * 4) * 0.3
		ring.Size = v3(0.08, s, s)
		ring.CFrame = CFrame.new(p.X, 0.14, p.Z) * CFrame.Angles(0, 0, math.pi / 2)
	elseif w.ring then
		Fx.give(w.ring)
		w.ring = nil
	end
	if m:GetAttribute("Shield") and not down then
		local s = w.shield or Fx.take("Ball", Vector3.one * 8, Color3.fromRGB(190, 255, 235), M.ForceField, 0.6)
		w.shield = s
		s.CFrame = CFrame.new(p)
	elseif w.shield then
		Fx.give(w.shield)
		w.shield = nil
	end
	if m:GetAttribute("Crown") and not down then
		if not w.crown then
			local crown: { BasePart } = {}
			w.crown = crown
			for i = 1, 5 do
				table.insert(crown, Fx.take("Wedge", v3(0.3, 1, 0.5), Color3.fromRGB(255, 214, 90), M.Neon, 0))
			end
		end
		for i, x in w.crown :: { BasePart } do
			local a = Fx.clock * 1.6 + i / 5 * math.pi * 2
			x.CFrame = CFrame.new(p + v3(math.cos(a) * 1.1, 3.9, math.sin(a) * 1.1)) * CFrame.Angles(0, -a, 0)
		end
	elseif w.crown then
		giveAll(w.crown)
		w.crown = nil
	end
	-- A whole great move shows on whoever has it.
	if (m:GetAttribute("Great") or 0) >= Config.GREAT.need and not down and rng:NextNumber() < 0.5 * Fx.q then
		local c = L[m:GetAttribute("Used") or "fire"]
		Fx.puff(p + v3(rng:NextNumber(-2, 2), -2.6, rng:NextNumber(-2, 2)), UP * 14, 0.5, 0.8, c.light, c.main, M.Neon)
	end
end

function Look.add(m: Model)
	local id = m:GetAttribute("Fighter")
	if type(id) == "number" then
		models[id] = m
		Pose.add(m)
	end
end
local function forget(m: Model)
	local w = worn[m]
	worn[m] = nil
	if w then
		giveAll(w.orbs)
		giveAll(w.ice or {})
		giveAll(w.crown or {})
		for _, x in { w.ring, w.shield } :: { any } do
			Fx.give(x)
		end
	end
end

RunService.RenderStepped:Connect(function(dt)
	for _, f in flying do
		f.t += dt
		local ahead = f.goal + f.v * math.min(0.12, Fx.clock - f.seen)
		f.p = f.p:Lerp(ahead, 1 - math.exp(-dt * 22))
		f.step(f, dt)
		if Fx.clock - f.seen > 14 then -- its end was never heard of
			land(f.id)
		end
	end
	for _, z in zones do
		z.step(dt)
	end
	for id, m in models do
		if m.Parent then
			wear(m, dt)
		else
			models[id] = nil
			forget(m)
		end
	end
	if #pulses > 0 then
		for i = #pulses, 1, -1 do
			pulses[i].t += dt
			if pulses[i].t > 1.5 then
				table.remove(pulses, i)
			end
		end
		for _, r in runes do
			local best, color = 0, r.base
			for _, q in pulses do
				local d = (r.at - q.p).Magnitude
				local k = math.clamp(1 - math.abs(d - q.t * 62) / 11, 0, 1) * math.clamp(1.6 - q.t, 0, 1)
				if k > best then
					best, color = k, q.color
				end
			end
			if best > 0.02 or r.lit then
				r.lit = best > 0.02
				r.part.Color = r.base:Lerp(color, best)
			end
		end
	end
end)

return Look
