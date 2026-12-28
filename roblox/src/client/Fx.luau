--!strict
-- What the elements are made of on screen: solid pieces that grow, fly, fall and are eaten away, out of a fixed store of parts, so a busy
-- fight costs the same as a quiet one. No pictures or models are downloaded. Numbers of pieces follow how fast this device is.
local GuiService = game:GetService("GuiService")
local RunService = game:GetService("RunService")
local Cam = require(script.Parent.Cam)

local Fx = {}
Fx.q = 1 -- 0.35 on a slow phone to 1
Fx.clock = 0
local folder = Instance.new("Folder")
folder.Name = "Fx"
folder.Parent = workspace
Fx.folder = folder

local FAR = CFrame.new(0, -400, 0)
local MOST = 420
local free: { [string]: { BasePart } } = { Block = {}, Ball = {}, Cylinder = {}, Wedge = {} }
local made = 0
local rng = Random.new()
Fx.rng = rng

function Fx.take(shape: string, size: Vector3, color: Color3, material: Enum.Material, see: number?): BasePart
	local list = free[shape]
	local p = table.remove(list)
	if not p then
		made += 1
		if shape == "Wedge" then
			p = Instance.new("WedgePart")
		else
			local x = Instance.new("Part")
			x.Shape = (Enum.PartType :: any)[shape]
			p = x
		end
		local n = p :: BasePart
		n.Anchored = true
		n.CanCollide = false
		n.CanTouch = false
		n.CanQuery = false
		n.CastShadow = false
		n.TopSurface = Enum.SurfaceType.Smooth
		n.BottomSurface = Enum.SurfaceType.Smooth
		n.Name = shape
		n.CFrame = FAR
		n.Parent = folder
	end
	local part = p :: BasePart
	part.Size = size
	part.Color = color
	part.Material = material
	part.Transparency = see or 0
	return part
end
function Fx.give(p: BasePart)
	p.CFrame = FAR
	table.insert(free[p.Name], p)
end
local function room(n: number): boolean
	return made < MOST or #free.Ball + #free.Block > n
end

-- ---------------------------------------------------------------- things that live a while
type Item = { t: number, secs: number, step: (k: number, dt: number) -> (), done: (() -> ())? }
local items: { Item } = {}
function Fx.run(secs: number, step: (k: number, dt: number) -> (), done: (() -> ())?)
	table.insert(items, { t = 0, secs = secs, step = step, done = done })
end
function Fx.after(secs: number, fn: () -> ())
	Fx.run(secs, function() end, fn)
end

-- How many of n this device should draw.
function Fx.n(n: number): number
	return math.max(1, math.floor(n * Fx.q + 0.5))
end
local function around(k: number): Vector3
	return Vector3.new(rng:NextNumber(-k, k), rng:NextNumber(-k, k), rng:NextNumber(-k, k))
end
Fx.around = around

-- A solid billow: swells, drifts, and is eaten away to nothing.
function Fx.puff(p: Vector3, v: Vector3, size: number, secs: number, a: Color3, b: Color3, material: Enum.Material?, see: number?)
	if not room(8) then
		return
	end
	local part = Fx.take("Ball", Vector3.one * 0.1, a, material or Enum.Material.SmoothPlastic, see)
	local s = size * rng:NextNumber(0.7, 1.25)
	Fx.run(secs * rng:NextNumber(0.75, 1.2), function(k, dt)
		p += v * dt
		v *= math.max(0, 1 - dt * 2.4)
		local grow = if k < 0.3 then 0.35 + k / 0.3 * 0.65 else 1 - ((k - 0.3) / 0.7) ^ 1.7
		part.Size = Vector3.one * math.max(0.05, s * grow)
		part.Color = a:Lerp(b, k)
		part.CFrame = CFrame.new(p)
	end, function()
		Fx.give(part)
	end)
end
-- A loose piece: thrown, falls, bounces once or twice, lies there and sinks away.
function Fx.chunk(p: Vector3, v: Vector3, size: number, secs: number, color: Color3, material: Enum.Material?, shape: string?)
	if not room(8) then
		return
	end
	local s = size * rng:NextNumber(0.6, 1.3)
	local part = Fx.take(shape or "Block", Vector3.new(s * rng:NextNumber(0.7, 1.3), s, s * rng:NextNumber(0.7, 1.3)), color, material or Enum.Material.Slate)
	local turn, spin = CFrame.Angles(rng:NextNumber(0, 6), rng:NextNumber(0, 6), 0), around(9)
	Fx.run(secs * rng:NextNumber(0.8, 1.2), function(k, dt)
		v += Vector3.new(0, -96 * dt, 0)
		p += v * dt
		if p.Y < s * 0.4 then
			p = Vector3.new(p.X, s * 0.4, p.Z)
			v = Vector3.new(v.X * 0.5, math.abs(v.Y) * 0.34, v.Z * 0.5)
			spin *= 0.4
		end
		turn *= CFrame.Angles(spin.X * dt, spin.Y * dt, spin.Z * dt)
		part.CFrame = (CFrame.new(p) - Vector3.new(0, math.max(0, k - 0.75) * 4 * s, 0)) * turn
	end, function()
		Fx.give(part)
	end)
end
-- A flat ring of light or dust running outwards along the ground.
function Fx.disc(p: Vector3, from: number, to: number, secs: number, color: Color3, see: number?)
	local part = Fx.take("Cylinder", Vector3.new(0.12, 1, 1), color, Enum.Material.Neon, see or 0.35)
	Fx.run(secs, function(k)
		local r = from + (to - from) * (1 - (1 - k) ^ 2.2)
		part.Size = Vector3.new(0.12, r * 2, r * 2)
		part.Transparency = (see or 0.35) + (1 - (see or 0.35)) * k
		part.CFrame = CFrame.new(p.X, p.Y + 0.1, p.Z) * CFrame.Angles(0, 0, math.pi / 2)
	end, function()
		Fx.give(part)
	end)
end
-- A bar between two points.
function Fx.bar(part: BasePart, a: Vector3, b: Vector3, thick: number)
	local l = (b - a).Magnitude
	if l > 0.05 then
		part.Size = Vector3.new(thick, thick, l)
		part.CFrame = CFrame.lookAt((a + b) / 2, b)
	end
end
-- A thin curved streak of wind or water round a centre, from angle a0 through `sweep`.
function Fx.arc(center: () -> CFrame, r: number, a0: number, sweep: number, secs: number, color: Color3, thick: number, see: number, rise: number?)
	local n = math.max(4, Fx.n(9))
	local parts: { BasePart } = {}
	for i = 1, n do
		parts[i] = Fx.take("Block", Vector3.one * 0.1, color, Enum.Material.Neon, see)
	end
	Fx.run(secs, function(k)
		local c = center()
		local head = a0 + sweep * math.min(1, k * 1.35)
		local tail = a0 + sweep * math.max(0, k * 1.35 - 0.35)
		for i, part in parts do
			local u0, u1 = (i - 1) / n, i / n
			local h0, h1 = tail + (head - tail) * u0, tail + (head - tail) * u1
			local y0, y1 = (rise or 0) * u0, (rise or 0) * u1
			Fx.bar(part, (c * CFrame.new(math.sin(h0) * r, y0, -math.cos(h0) * r)).Position, (c * CFrame.new(math.sin(h1) * r, y1, -math.cos(h1) * r)).Position, thick * math.sin(u1 * math.pi * 0.85 + 0.25))
			part.Transparency = see + (1 - see) * k * k
		end
	end, function()
		for _, part in parts do
			Fx.give(part)
		end
	end)
end

-- ---------------------------------------------------------------- lights and sparks, a few of each, taken in turn
local lamps: { { part: BasePart, light: PointLight, id: number } } = {}
for i = 1, 6 do
	local part = Instance.new("Part")
	part.Name = "Lamp"
	part.Size = Vector3.one * 0.2
	part.Transparency = 1
	part.Anchored = true
	part.CanCollide = false
	part.CanQuery = false
	part.CanTouch = false
	part.CFrame = FAR
	part.Parent = folder
	local light = Instance.new("PointLight")
	light.Enabled = false
	light.Shadows = false
	light.Parent = part
	lamps[i] = { part = part, light = light, id = 0 }
end
local lampAt = 0
function Fx.lamp(color: Color3, range: number, bright: number): (Vector3, number) -> ()
	lampAt = lampAt % #lamps + 1
	local l = lamps[lampAt]
	l.id += 1
	local id = l.id
	l.light.Color, l.light.Range = color, range
	-- Call it with where and how strongly, every frame; 0 puts it out.
	return function(p, k)
		if l.id == id then
			l.light.Enabled = k > 0.01
			l.light.Brightness = bright * k
			l.part.CFrame = if k > 0.01 then CFrame.new(p) else FAR
		end
	end
end
function Fx.flash(p: Vector3, color: Color3, range: number, bright: number, secs: number)
	local lit = Fx.lamp(color, range, bright)
	Fx.run(secs, function(k)
		lit(p, 1 - k)
	end, function()
		lit(p, 0)
	end)
end

local sparks: { [string]: { host: BasePart, e: ParticleEmitter, till: number } } = {}
local emits = true
local function emitter(name: string, make: (ParticleEmitter) -> ())
	local host = Instance.new("Part")
	host.Name = "Spark"
	host.Size = Vector3.one * 0.5
	host.Transparency = 1
	host.Anchored = true
	host.CanCollide = false
	host.CanQuery = false
	host.CanTouch = false
	host.CFrame = FAR
	host.Parent = folder
	local e = Instance.new("ParticleEmitter")
	e.Rate = 0
	e.SpreadAngle = Vector2.new(180, 180)
	make(e)
	e.Parent = host
	sparks[name] = { host = host, e = e, till = 0 }
end
local function fade(a: number, b: number): NumberSequence
	return NumberSequence.new(a, b)
end
emitter("ember", function(e)
	e.Color = ColorSequence.new(Color3.fromRGB(255, 220, 130), Color3.fromRGB(255, 90, 20))
	e.LightEmission = 1
	e.Size = fade(0.5, 0)
	e.Lifetime = NumberRange.new(0.4, 1)
	e.Speed = NumberRange.new(8, 26)
	e.Acceleration = Vector3.new(0, 14, 0)
	e.Drag = 2
end)
emitter("drop", function(e)
	e.Color = ColorSequence.new(Color3.fromRGB(200, 240, 255), Color3.fromRGB(80, 170, 235))
	e.LightEmission = 0.4
	e.Size = fade(0.45, 0.1)
	e.Lifetime = NumberRange.new(0.4, 0.8)
	e.Speed = NumberRange.new(10, 30)
	e.Acceleration = Vector3.new(0, -70, 0)
end)
emitter("dust", function(e)
	e.Color = ColorSequence.new(Color3.fromRGB(206, 186, 152))
	e.Size = fade(0.8, 2.4)
	e.Transparency = fade(0.45, 1)
	e.Lifetime = NumberRange.new(0.5, 1.1)
	e.Speed = NumberRange.new(4, 16)
	e.Drag = 3
end)
emitter("wind", function(e)
	e.Color = ColorSequence.new(Color3.fromRGB(240, 255, 250))
	e.LightEmission = 0.5
	e.Size = fade(0.3, 0)
	e.Transparency = fade(0.2, 1)
	e.Lifetime = NumberRange.new(0.3, 0.7)
	e.Speed = NumberRange.new(14, 34)
	e.Drag = 2
end)
local KIND = { fire = "ember", water = "drop", earth = "dust", air = "wind" }
function Fx.spark(p: Vector3, el: string, n: number)
	local s = sparks[KIND[el] or el]
	if not s then
		return
	end
	s.host.CFrame = CFrame.new(p)
	if emits then
		emits = pcall(function()
			s.e:Emit(Fx.n(n))
		end)
	end
	if not emits then -- StudioR's play test has no Emit yet: open the tap for a moment instead
		s.e.Rate, s.e.Enabled = Fx.n(n) * 14, true
		s.till = Fx.clock + 0.07
	end
end

-- ---------------------------------------------------------------- every frame
local slow, fast = 0, 0
RunService.RenderStepped:Connect(function(dt)
	Fx.clock += dt
	for i = #items, 1, -1 do
		local x = items[i]
		x.t += dt
		if x.t >= x.secs then
			items[i] = items[#items]
			items[#items] = nil
			if x.done then
				x.done()
			end
		else
			x.step(x.t / x.secs, dt)
		end
	end
	for _, s in sparks do
		if s.till > 0 and Fx.clock > s.till then
			s.till, s.e.Rate, s.e.Enabled = 0, 0, false
		end
	end
	-- Fewer pieces where the picture is late, more where there is time to spare.
	if dt > 1 / 45 then
		slow += dt
		fast = 0
		if slow > 1 then
			slow = 0
			Fx.q = math.max(0.35, Fx.q - 0.15)
		end
	else
		fast += dt
		slow = math.max(0, slow - dt * 0.5)
		if fast > 8 then
			fast = 0
			Fx.q = math.min(1, Fx.q + 0.1)
		end
	end
end)
function Fx.calm(): boolean
	return GuiService.ReducedMotionEnabled
end
Fx.shake = Cam.shake

return Fx
