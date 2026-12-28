--!strict
-- Starts the arena: who comes, the rounds, the bots, and what players are allowed to ask for.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local Shared = ReplicatedStorage:WaitForChild("Shared")
local Config = require(Shared.Config)
local Rules = require(Shared.Rules)
local Net = require(Shared.Net)
local Fight = require(script.Parent.Fight)
local Bots = require(script.Parent.Bots)
local Body = require(script.Parent.Body)
local Save = require(script.Parent.Save)
require(script.Parent.World)
Save.keep()

type Fighter = Fight.Fighter
local RING, ROUND = Config.RING, Config.ROUND

-- ---------------------------------------------------------------- the one you practise on
local golem: Fighter
do
	local model = Body.make("Old Stone", "earth", RING.golem + Vector3.new(0, 3, 0), true)
	model:PivotTo(CFrame.lookAt(RING.golem + Vector3.new(0, 3, 0), Vector3.new(RING.start.X, 3, RING.start.Z)))
	model.Parent = workspace
	golem = Fight.add(model, "Old Stone")
	golem.golem = true
	golem.root.Anchored = true
	model:SetAttribute("Golem", true)
end

-- ---------------------------------------------------------------- players
local allowance: { [Player]: number } = {}

local function board(player: Player)
	local stats = Instance.new("Folder")
	stats.Name = "leaderstats"
	for _, n in { "KOs", "Wins" } do
		local v = Instance.new("IntValue") :: IntValue
		v.Name = n
		v.Parent = stats
	end
	stats.Parent = player
end
local function showKept(player: Player)
	local k = Save.of(player)
	if not k then
		return
	end
	local name, i, on = Rules.rank(k.xp)
	player:SetAttribute("Rank", name)
	player:SetAttribute("RankOn", math.floor(on * 100))
	player:SetAttribute("RankIs", i)
	player:SetAttribute("Taught", k.taught)
	local best, most = "fire", -1
	for _, el in Config.ELEMENTS do
		if k.els[el] > most then
			best, most = el, k.els[el]
		end
	end
	player:SetAttribute("Best", if most > 0 then best else "")
	local stats = player:FindFirstChild("leaderstats")
	local wins = stats and stats:FindFirstChild("Wins")
	if wins then
		(wins :: any).Value = k.wins
	end
end

local function arrive(player: Player, model: Model)
	local old = Fight.of(player)
	if old then
		Fight.remove(old)
	end
	local hum = model:WaitForChild("Humanoid", 10)
	local root = model:WaitForChild("HumanoidRootPart", 10)
	if not hum or not root or not model.Parent then
		return
	end
	local f = Fight.add(model, player.DisplayName, player)
	if old then
		f.kos, f.great = old.kos, old.great
	end
	f.till.shield = Fight.now + Config.SHIELD
	-- Somebody who knows it starts in the ring; somebody new, in front of the old stone.
	local k = Save.of(player)
	if (k and k.taught) or old then
		Fight.place(f, Fight.spot())
	else
		Fight.place(f, RING.start, RING.golem)
	end
	(hum :: Humanoid).Died:Connect(function() -- they reset, or fell out of the world
		if Fight.of(player) == f and not f.down then
			f.down = true
		end
	end)
end
local function join(player: Player)
	board(player)
	Save.load(player)
	showKept(player)
	player.CharacterAdded:Connect(function(model)
		arrive(player, model)
	end)
	if player.Character then
		arrive(player, player.Character)
	end
end
Players.PlayerAdded:Connect(join)
for _, p in Players:GetPlayers() do
	task.spawn(join, p)
end
Players.PlayerRemoving:Connect(function(player)
	local f = Fight.of(player)
	if f then
		Fight.remove(f)
	end
	allowance[player] = nil
	Save.drop(player)
end)

local STROKES = { tap = true, up = true, side = true, circle = true, down = true }
local STANCES = { still = true, toward = true, back = true }
local function share(x: any): number
	return if type(x) == "number" and x == x then math.clamp(x, -1, 1) else 0
end
Net.Cast.OnServerEvent:Connect(function(player, stroke: any, stance: any, side: any, swing: any, target: any)
	-- Twelve asks a second and no more, whatever a changed game sends.
	local left = (allowance[player] or 12) - 1
	allowance[player] = left
	if left < 0 then
		return
	end
	local f = Fight.of(player)
	if not f then
		return
	end
	local t = if type(target) == "number" then Fight.find(target) else nil
	if t and (t.pos - f.pos).Magnitude > Config.LOCK + 15 then
		t = nil
	end
	if stroke == "great" then
		Fight.great(f, t)
	elseif stroke == "drop" then
		Fight.drop(f)
	elseif stroke == "taught" then
		local k = Save.of(player)
		if k and not k.taught then
			k.taught = true
			Save.touch(player)
			showKept(player)
		end
	elseif stroke == "enter" then -- the lessons are over, or skipped
		if not f.down and not Fight.inRing(f) then
			Fight.place(f, Fight.spot())
		end
	elseif type(stroke) == "string" and type(stance) == "string" and STROKES[stroke] and STANCES[stance] then
		Fight.cast(f, stroke, stance, share(side), share(swing), t)
	end
end)
Net.Lead.OnServerEvent:Connect(function(player, x: any, y: any)
	local f = Fight.of(player)
	if f then
		Fight.lead(f, share(x), share(y))
	end
end)

-- ---------------------------------------------------------------- what is earned
Fight.onEarn = function(f: Fighter, what: string, el: string?)
	local player = f.player
	local k = player and Save.of(player)
	local n = (Config.XP :: any)[what]
	if not player or not k or not n then
		return
	end
	k.xp += n
	local with = el or ""
	if k.els[with] then
		k.els[with] += 1
	end
	if what == "ko" then
		k.kos += 1
		k.best = math.max(k.best, f.streak)
		local stats = player:FindFirstChild("leaderstats")
		local v = stats and stats:FindFirstChild("KOs")
		if v then
			(v :: any).Value = f.kos
		end
	end
	Save.touch(player)
	if what ~= "hit" or k.xp % 10 == 0 then
		showKept(player)
	end
end
Fight.onKo = function(f, by)
	Net.Say:FireAllClients({ k = "ko", who = f.name, by = by and by.name or "", id = f.id, byId = by and by.id or 0, streak = by and by.streak or 0 })
	Fight.after(Config.BACK, function()
		if f.down and f.root.Parent and table.find(Fight.list, f) then
			if f.bot and f.bot.leaving then
				Bots.remove(f)
			else
				Fight.place(f, Fight.spot())
			end
		end
	end)
end

-- ---------------------------------------------------------------- bots make up the number
local function level(): number
	local best = 0
	for _, p in Players:GetPlayers() do
		best = math.max(best, p:GetAttribute("RankIs") or 1)
	end
	return if best <= 1 then 1 elseif best <= 3 then 2 else 3
end
local function fill()
	local people, bots = 0, {}
	for _, f in Fight.list do
		if f.player then
			people += 1
		elseif f.bot and not f.bot.leaving then
			table.insert(bots, f)
		end
	end
	local want = if people == 0 then 0 else math.max(0, ROUND.fighters - people)
	local skill = level()
	for i = #bots + 1, want do
		-- Not all alike: one a step below, one a step above.
		Bots.add(math.clamp(skill + (if i == 1 then -1 elseif i == want and skill > 1 then 1 else 0), 1, 3))
	end
	for i = want + 1, #bots do
		bots[i].bot.leaving = true
		if not Fight.on(bots[i], "fought") then
			Bots.remove(bots[i])
		end
	end
end

-- ---------------------------------------------------------------- rounds
local state = { k = "round", on = true, left = ROUND.secs, first = ROUND.first }
local function leader(): Fighter?
	local best: Fighter? = nil
	for _, f in Fight.list do
		if not f.golem and f.kos > 0 and (not best or f.kos > best.kos) then
			best = f
		end
	end
	return best
end
local function standings(): { any }
	local list: { any } = {}
	for _, f in Fight.list do
		if not f.golem then
			table.insert(list, { id = f.id, name = f.name, kos = f.kos, falls = f.falls, bot = f.bot ~= nil })
		end
	end
	table.sort(list, function(a: any, b: any)
		return if a.kos == b.kos then a.falls < b.falls else a.kos > b.kos
	end)
	return list
end
local function over()
	Fight.live = false
	Fight.clear()
	local win = leader()
	if win then
		win.model:SetAttribute("Crown", true)
		if win.player and Fight.onEarn then
			Fight.onEarn(win, "win")
			local k = Save.of(win.player)
			if k then
				k.wins += 1
				showKept(win.player)
			end
		end
	end
	state.on, state.left = false, ROUND.pause
	Net.Say:FireAllClients({ k = "over", list = standings(), win = win and win.id or 0, secs = ROUND.pause })
	for _, p in Players:GetPlayers() do
		task.spawn(Save.write, p)
	end
end
local function start()
	for _, f in Fight.list do
		f.kos, f.falls, f.streak = 0, 0, 0
		if not f.golem and not f.down and Fight.inRing(f) then
			Fight.place(f, Fight.spot())
		end
	end
	Fight.live = true
	state.on, state.left = true, ROUND.secs
	Net.Say:FireAllClients({ k = "start", secs = ROUND.secs, first = ROUND.first })
end

local second, tenth = 0, 0
RunService.Heartbeat:Connect(function(dt)
	dt = math.min(dt, 0.1)
	Bots.step(dt)
	Fight.step(dt)
	golem.hp = Config.HEALTH
	tenth += dt
	if tenth > 0.1 then
		tenth = 0
		for p, n in allowance do
			allowance[p] = math.min(12, n + 1.2)
		end
	end
	if #Players:GetPlayers() == 0 then
		return
	end
	state.left -= dt
	second += dt
	if second >= 1 then
		second = 0
		fill()
		local lead = leader()
		workspace:SetAttribute("Left", math.max(0, math.ceil(state.left)))
		workspace:SetAttribute("On", state.on)
		workspace:SetAttribute("Lead", if lead then lead.id else 0)
		workspace:SetAttribute("LeadKos", if lead then lead.kos else 0)
		if state.on and lead and lead.kos >= ROUND.first then
			over()
		end
	end
	if state.left <= 0 then
		if state.on then
			over()
		else
			for _, f in Fight.list do
				f.model:SetAttribute("Crown", nil)
			end
			start()
		end
	end
end)
