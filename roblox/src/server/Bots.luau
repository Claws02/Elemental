--!strict
-- Wielders the server plays, so there is always a fight. They use the same strokes as anybody and are told apart by a "bot" beside their name.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Shared = ReplicatedStorage:WaitForChild("Shared")
local Config = require(Shared.Config)
local Rules = require(Shared.Rules)
local Fight = require(script.Parent.Fight)
local Body = require(script.Parent.Body)

type Fighter = Fight.Fighter
local Bots = {}
local rng = Random.new()
local folder = Instance.new("Folder")
folder.Name = "Bots"
folder.Parent = workspace
local ELS = Config.ELEMENTS

function Bots.add(skill: number): Fighter
	local el = ELS[rng:NextInteger(1, 4)]
	local taken: { [string]: boolean } = {}
	for _, f in Fight.list do
		taken[f.name] = true
	end
	local names = { (Config.BOTS.names :: any)[el] }
	for _, n in Config.BOTS.more do
		table.insert(names, n)
	end
	local name = names[1]
	for _, n in names do
		if not taken[n] then
			name = n
			break
		end
	end
	local model = Body.make(name, el, Fight.spot())
	model.Parent = folder
	local f = Fight.add(model, name)
	model:SetAttribute("Bot", true)
	pcall(function()
		f.root:SetNetworkOwner(nil) -- the server moves it, whoever stands near
	end)
	f.bot = { skill = Config.BOTS.skill[skill], level = skill, likes = el, nextAt = Fight.now + rng:NextNumber(1, 2.4), think = 0, side = 1, turn = 0, foe = nil, great = 0, want = 22 }
	f.used = el
	f.till.shield = Fight.now + Config.SHIELD
	return f
end
function Bots.remove(f: Fighter)
	Fight.remove(f)
	f.model:Destroy()
end
function Bots.level(f: Fighter, skill: number)
	f.bot.skill, f.bot.level = Config.BOTS.skill[skill], skill
end

local FAR = { { "tap", "still", 5 }, { "up", "still", 3 }, { "circle", "still", 3 }, { "down", "still", 3 }, { "up", "toward", 3 }, { "tap", "toward", 1.5 }, { "side", "toward", 2 } }
local NEAR = { { "side", "still", 5 }, { "tap", "back", 3 }, { "circle", "toward", 2.5 }, { "up", "toward", 2 }, { "tap", "still", 1.5 }, { "circle", "still", 2 }, { "down", "still", 1.5 } }
local function choose(list: { any }, want: ((string) -> number)?): (string, string)
	local sum = 0
	local w: { number } = {}
	for i, m in list do
		w[i] = m[3] * (if want then want(m[1]) else 1)
		sum += w[i]
	end
	local r = rng:NextNumber(0, sum)
	for i, m in list do
		r -= w[i]
		if r <= 0 then
			return m[1], m[2]
		end
	end
	return list[1][1], list[1][2]
end

local function foeOf(f: Fighter): Fighter?
	local best, score = nil :: Fighter?, math.huge
	for _, g in Fight.list do
		if not g.golem and Fight.enemy(f, g) then
			local s = (g.pos - f.pos).Magnitude
			local crowd = 0
			for _, h in Fight.list do
				if h.bot and h ~= f and h.bot.foe == g then
					crowd += 1
				end
			end
			-- Two at most on any one, and whoever struck them last.
			s += if g.player then math.max(0, crowd - 1) * 45 else crowd * 30
			if Fight.now - (f.hitBy[g.id] or -99) < 4 then
				s -= 22
			end
			if s < score then
				best, score = g, s
			end
		end
	end
	return best
end

-- Something is coming at them: is it nearly here?
local function coming(f: Fighter): any
	for _, s in Fight.shots do
		if s.by ~= f and s.target == f and (s.p - f.pos).Magnitude < 24 then
			return s
		end
	end
	return nil
end

local function think(f: Fighter)
	local b, S = f.bot, f.bot.skill
	b.foe = foeOf(f)
	local foe = b.foe :: Fighter?
	local go = Vector3.zero
	local out = Vector3.new(f.pos.X, 0, f.pos.Z)
	if foe then
		local to = Vector3.new(foe.pos.X - f.pos.X, 0, foe.pos.Z - f.pos.Z)
		local far = to.Magnitude
		local dir = if far > 0.1 then to / far else Vector3.xAxis
		local right = Vector3.new(-dir.Z, 0, dir.X)
		if Fight.now > b.turn then
			b.turn = Fight.now + rng:NextNumber(0.8, 2.4)
			b.side = if rng:NextNumber() < 0.5 then 1 else -1
			b.want = rng:NextNumber(15, 32)
		end
		go = right * b.side * 0.8 + dir * math.clamp((far - b.want) / 8, -1, 1)
		if f.raising then
			-- Leads it as well as it aims.
			Fight.lead(f, rng:NextNumber(-1, 1) * (1 - S.aim) * 0.5, rng:NextNumber(-1, 1) * (1 - S.aim) * 0.5)
			local g = f.raising
			if g.t > 1.6 and (Vector3.new(foe.pos.X - g.p.X, 0, foe.pos.Z - g.p.Z)).Magnitude < 7 then
				Fight.drop(f)
			end
		elseif f.great >= Config.GREAT.need and S.great > 0 then
			b.great = if b.great == 0 then Fight.now + S.great * rng:NextNumber(0.5, 1.5) else b.great
			if Fight.now > b.great and far > 18 then
				b.great = 0
				Fight.great(f, foe)
			end
		end
		local shot = coming(f)
		if shot and not b.saw and rng:NextNumber() < S.guard then
			-- Answer it: a wall, wind, or water for fire.
			local r = rng:NextNumber()
			if shot.el == "fire" and r < 0.35 then
				Fight.cast(f, "side", "back", 0, 0, foe)
			elseif shot.r > 2.2 or r < 0.7 then
				Fight.cast(f, "up", "back", 0, 0, foe)
			else
				Fight.cast(f, "circle", "back", 1, 0, foe)
			end
			b.nextAt = math.max(b.nextAt, Fight.now + 0.7)
		end
		b.saw = shot ~= nil
		for _, z in Fight.zones do -- out of the lava
			if z.kind == "lava" and (z.p - f.pos).Magnitude < z.r + 5 then
				go = Vector3.new(f.pos.X - z.p.X, 0, f.pos.Z - z.p.Z).Unit * 1.5
			end
		end
		if Fight.on(f, "frozen") and rng:NextNumber() < 0.15 * b.level then
			Fight.cast(f, "tap", "still", 0, 0, foe)
		end
		if Fight.now > b.nextAt and far < Config.LOCK and not f.raising then
			b.nextAt = Fight.now + S.every * rng:NextNumber(0.7, 1.4)
			local last = f.casts[#f.casts]
			local pairing = last and Fight.now - last.t < 3.5 and rng:NextNumber() < S.pair
			local finishing = f.paired and f.paired.to == foe and rng:NextNumber() < S.pair
			local stroke, stance = choose(if far < 19 then NEAR else FAR, function(s: string): number
				local el = Rules.elementOf(s, f.used)
				local k = if el == b.likes then 2.2 else 1
				if finishing then
					k *= if s == "down" then 12 else 0.4
				elseif pairing then
					k *= if el ~= (last :: any).el and s ~= "down" then 3 else 0.2
				end
				return k
			end)
			if far > 27 and stroke == "side" and stance == "still" then
				stance = "toward"
			end
			local side = if rng:NextNumber() < S.aim * 0.6 then (if rng:NextNumber() < 0.5 then -1 else 1) else 0
			Fight.cast(f, stroke, stance, side, if rng:NextNumber() < S.aim * 0.4 then rng:NextNumber(-1, 1) else 0, foe)
		elseif rng:NextNumber() < 0.02 * b.level then
			f.hum.Jump = true
		end
		if (S.aim < 1 or Fight.now > b.turn - 0.5) and #Fight.shots > 0 and S.aim > 0.6 then
			-- Better ones lead what they threw toward where you are going.
			local v = foe.root.AssemblyLinearVelocity
			local k = math.clamp(v:Dot(right) / 40, -1, 1)
			if math.abs(k) > 0.2 then
				Fight.lead(f, k, 0)
			end
		end
	elseif out.Magnitude > 20 then
		go = -out.Unit * 0.6
	end
	if out.Magnitude > Config.RING.r - 7 then -- never out of the ring
		go -= out.Unit * 1.6
	end
	-- And not through each other.
	for _, g in Fight.list do
		if g ~= f and g.bot and not g.down then
			local d = f.pos - g.pos
			if d.Magnitude < 7 and d.Magnitude > 0.1 then
				go += Vector3.new(d.X, 0, d.Z).Unit * 0.6
			end
		end
	end
	f.hum:Move(if go.Magnitude > 0.1 then Vector3.new(go.X, 0, go.Z).Unit else Vector3.zero)
	f.hum.AutoRotate = foe == nil
end

function Bots.step(dt: number)
	for _, f in table.clone(Fight.list) do
		local b = f.bot
		if not b or f.down or not f.root.Parent then
			continue
		end
		b.think -= dt
		if b.think <= 0 then
			b.think = 0.15
			think(f)
		end
		local foe = b.foe
		if foe and not Fight.on(f, "fell") and not Fight.on(f, "frozen") then
			local to = Vector3.new(foe.pos.X - f.root.Position.X, 0, foe.pos.Z - f.root.Position.Z)
			if to.Magnitude > 1 then
				local want = CFrame.lookAt(f.root.Position, f.root.Position + to)
				f.root.CFrame = CFrame.new(f.root.Position) * f.root.CFrame.Rotation:Lerp(want.Rotation, math.min(1, dt * 9)):Orthonormalize()
			end
		end
	end
end

return Bots
